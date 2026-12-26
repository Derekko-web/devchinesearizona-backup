import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const workflowPath = path.join(process.cwd(), '..', '..', '.github', 'workflows', 'deploy-dev.yml');
const rootGitignorePath = path.join(process.cwd(), '..', '..', '.gitignore');

describe('Deploy Dev SSH setup', () => {
  it('retries VPS host key scans and falls back without disabling host checking', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('name: dev');
    expect(workflow).toContain('url: https://dev.chinesearizona.com');
    expect(workflow).toContain('for attempt in 1 2 3 4 5; do');
    expect(workflow).toContain('VPS_SSH_KNOWN_HOSTS: ${{ secrets.DEV_VPS_SSH_KNOWN_HOSTS }}');
    expect(workflow).toContain('ssh-keyscan -4 -H -T 30 -p "$VPS_PORT" "$VPS_HOST"');
    expect(workflow).toContain('sleep $((attempt * 5))');
    expect(workflow).toContain('StrictHostKeyChecking=accept-new');
    expect(workflow).toContain('-o ConnectionAttempts=5');
    expect(workflow).toContain('-o ConnectTimeout=20');
    expect(workflow).toContain('-o StrictHostKeyChecking="$SSH_STRICT_HOST_KEY_CHECKING"');
    expect(workflow).toContain('-o UserKnownHostsFile="$HOME/.ssh/known_hosts"');
    expect(workflow).not.toContain('StrictHostKeyChecking=no');
  });
});

describe('Deploy Dev rollback', () => {
  it('uses each approved dev source, floor and SHA during build, PM2 and smoke after a failed deployment', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const start = workflow.indexOf('cd /var/www/dev.chinesearizona.com/web');
    const finish = workflow.indexOf('\n          REMOTE', start);
    expect(start).toBeGreaterThan(0);
    expect(finish).toBeGreaterThan(start);
    const script = workflow.slice(start, finish).replace(/^ {10}/gm, '').replaceAll('/var/www', '"$TEST_ROOT"');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-dev-settings-'));
    try {
      const web = path.join(root, 'dev.chinesearizona.com', 'web');
      const settings = 'scripts/directory/release-settings.mjs';
      fs.mkdirSync(path.dirname(path.join(web, settings)), { recursive: true });
      fs.copyFileSync(path.join(process.cwd(), settings), path.join(web, settings));
      fs.writeFileSync(path.join(web, '.env.local'), 'DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
      const records = path.join(root, 'runtime', 'directory-releases');
      fs.mkdirSync(records, { recursive: true });
      fs.writeFileSync(path.join(records, 'old.json'), JSON.stringify({
        source: 'snapshot', mode: 'snapshot', minimum: '85',
      }));

      // Execute the workflow's actual build-to-rollback shell, with all service
      // and Git commands stubbed. The first smoke fails deliberately.
      const stubs = `
        set -euo pipefail
        previous_sha=old
        DEPLOY_SHA=new
        runtime_data_root="$TEST_ROOT/runtime"
        git() { return 0; }
        node() { if [ "$1" = scripts/directory/release-settings.mjs ]; then command node "$@"; fi; }
        log_settings() {
          echo "$1 $GIT_SHA $NEXT_DEPLOYMENT_ID $SMOKE_EXPECTED_GIT_SHA $DIRECTORY_SOURCE $SMOKE_EXPECTED_DIRECTORY_MODE $SMOKE_MIN_DIRECTORY_COUNT" >> "$TEST_ROOT/log"
        }
        pm2() { if [ "$1" = startOrReload ]; then log_settings pm2; fi; }
        npm() {
          if [ "$1" = run ] && [ "$2" = build ]; then log_settings build; fi
          if [ "$1" = run ] && [ "$2" = smoke:dev ]; then
            log_settings smoke
            if [ "$GIT_SHA" = new ]; then return 1; fi
          fi
          return 0
        }
      `;
      const result = spawnSync('bash', ['-c', stubs + '\n' + script], {
        cwd: root, encoding: 'utf8', env: { NODE_ENV: 'production', PATH: process.env.PATH, TEST_ROOT: root,
          DIRECTORY_SOURCE: 'database', SMOKE_EXPECTED_DIRECTORY_MODE: 'database', SMOKE_MIN_DIRECTORY_COUNT: '1' },
      });
      expect(result.status, result.stderr).toBe(1);
      expect(fs.readFileSync(path.join(root, 'log'), 'utf8').trim().split('\n')).toEqual([
        'build new new new local local 200', 'pm2 new new new local local 200', 'smoke new new new local local 200',
        'build old old old snapshot snapshot 85', 'pm2 old old old snapshot snapshot 85', 'smoke old old old snapshot snapshot 85',
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('restores the previous checkout if post-reload smoke fails', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('previous_sha="$(git rev-parse HEAD)"');
    expect(workflow).toContain('rollback_to_previous_sha()');
    expect(workflow).toContain('Smoke failed; rolling back to previous SHA $previous_sha.');
    expect(workflow).toContain('git checkout --force -B main "$previous_sha"');
    expect(workflow).toContain('git checkout --force --detach "$previous_sha"');
    expect(workflow).toContain('export GIT_SHA="$previous_sha"');
    expect(workflow).toContain('rollback_to_previous_sha || true');
  });
});

describe('Deploy Dev readiness', () => {
  it('waits for the reloaded app to serve the deployed SHA before smoke', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('wait_for_app_ready()');
    expect(workflow).toContain('app_health_url="http://127.0.0.1:3002/api/health"');
    expect(workflow).toContain('body && body.gitSha === expected');

    const deployReload = workflow.indexOf('export GIT_SHA="$DEPLOY_SHA"');
    const deployWait = workflow.indexOf('wait_for_app_ready "$DEPLOY_SHA" || true');
    const deploySmoke = workflow.indexOf('if ! npm run smoke:dev; then');
    expect(deployReload).toBeGreaterThan(-1);
    expect(deployWait).toBeGreaterThan(deployReload);
    expect(deploySmoke).toBeGreaterThan(deployWait);
  });

  it('smokes the rollback against the rolled-back SHA after it is serving', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const rollbackStart = workflow.indexOf('rollback_to_previous_sha() {');
    const rollbackEnd = workflow.indexOf('if ! npm run smoke:dev; then');
    const rollback = workflow.slice(rollbackStart, rollbackEnd);

    expect(rollbackStart).toBeGreaterThan(-1);
    expect(rollback).toContain('export SMOKE_EXPECTED_GIT_SHA="$previous_sha"');

    const rollbackWait = rollback.indexOf('wait_for_app_ready "$previous_sha" || true');
    const rollbackSmoke = rollback.indexOf('npm run smoke:dev');
    expect(rollbackWait).toBeGreaterThan(rollback.indexOf('pm2 startOrReload'));
    expect(rollbackSmoke).toBeGreaterThan(rollbackWait);
  });
});

describe('Deploy Dev build hygiene', () => {
  it('clears stale next dev types before every VPS build', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const lines = workflow.split('\n').map((line) => line.trim());
    const buildLines = lines.flatMap((line, index) => (line === 'npm run build' ? [index] : []));

    // One build for the deploy, one for the rollback.
    expect(buildLines).toHaveLength(2);
    for (const buildLine of buildLines) {
      const preceding = lines.slice(Math.max(0, buildLine - 3), buildLine);
      expect(preceding).toContain('rm -rf .next/dev');
    }
  });
});

describe('Deploy Dev gate', () => {
  it('requires every deploy target to be a main SHA with successful Dev CI', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('actions: read');
    expect(workflow).toContain('- name: Check deploy SHA is verified main');
    expect(workflow).toContain('git merge-base --is-ancestor "$deploy_sha" origin/main');
    expect(workflow).toContain('Deploy target $deploy_sha is not on main. Deploy Dev only accepts main commits.');
    expect(workflow).toContain('Deploy target $deploy_sha came from a successful Dev CI workflow_run.');
    expect(workflow).toContain('/actions/workflows/ci.yml/runs');
    expect(workflow).toContain('-f head_sha="$deploy_sha"');
    expect(workflow).toContain('Deploy Dev for main SHA $deploy_sha requires a successful Dev CI run first.');
    expect(workflow).toContain('Dev CI is the deploy gate and includes ci-required, npm run verify, npm run e2e, and scraper checks when applicable.');
  });
});

describe('Deploy Dev dirty tree guard', () => {
  it('only migrates known generated runtime data paths before requiring a clean checkout', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('runtime_data_root="/var/www/runtime-data/dev.chinesearizona.com/web"');
    expect(workflow).toContain('git_exclude_path="$(git rev-parse --git-path info/exclude)"');
    expect(workflow).toContain("'/runtime-data/' >> \"$git_exclude_path\"");
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/sites/austin/radar-runtime/store.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/sites/los-angeles/radar-runtime/store.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/sf-bay-radar-runtime/store.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/article-ingest-staging/english-translation-cache.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/article-ingest-staging/chinese-translation-cache.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/data/article-ingest-staging/sync-manifest.json"'
    );
    expect(workflow).toContain(
      '"dev.chinesearizona.com/web/src/data/generated-local-articles.json"'
    );
    expect(workflow).toContain(
      'ARTICLE_EN_TRANSLATION_CACHE_PATH="$runtime_data_root/data/article-ingest-staging/english-translation-cache.json"'
    );
    expect(workflow).toContain(
      'ARTICLE_ZH_TRANSLATION_CACHE_PATH="$runtime_data_root/data/article-ingest-staging/chinese-translation-cache.json"'
    );
    expect(workflow).toContain('if [ -n "$unsafe_dirty" ]; then');
    expect(workflow).toContain('runtime_article_count()');
    expect(workflow).toContain('should_preserve_external_runtime_data()');
    expect(workflow).toContain(
      'Preserving non-empty runtime data fixture $external_path; checked-out source has no articles.'
    );
    expect(workflow).toContain('git checkout -- "${generated_data_paths[@]}"');
    expect(workflow).toContain('Seeded runtime data fixture $external_path');
    expect(workflow).toContain('git status --porcelain --untracked-files=all');
  });

  it('migrates every tracked file the weekly article sync rewrites on the server (#604)', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const pipeline = fs.readFileSync(path.join(process.cwd(), 'scripts', 'article_ingest', 'pipeline.py'), 'utf8');
    const list = workflow.match(/generated_data_paths=\(\n([\s\S]*?)\n\s*\)\n/);
    expect(list).not.toBeNull();
    const allowed = Array.from(list![1].matchAll(/^\s*"([^"]+)"$/gm), (match) => match[1]);

    // scripts/article_ingest/pipeline.py writes these two files on every run.
    expect(pipeline).toContain('"src" / "data" / "generated-imported-articles.json"');
    expect(pipeline).toContain('output_dir / "sync-manifest.json"');
    expect(allowed).toEqual(
      expect.arrayContaining([
        'dev.chinesearizona.com/web/src/data/generated-imported-articles.json',
        'dev.chinesearizona.com/web/data/article-ingest-staging/sync-manifest.json',
      ])
    );
    // `git checkout -- <list>` resets them after migrating, so each must exist in the repo.
    for (const allowedPath of allowed) {
      expect(fs.existsSync(path.join(process.cwd(), '..', '..', allowedPath)), allowedPath).toBe(true);
    }
  });

  it('keeps migrated runtime data outside dirty-tree status checks', () => {
    const gitignore = fs.readFileSync(rootGitignorePath, 'utf8');

    expect(gitignore).toContain('/runtime-data/');
  });
});

describe('Deploy Dev local article repair', () => {
  it('repairs the runtime local article list after the new code serves and before smoke', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const wait = workflow.indexOf('wait_for_app_ready "$DEPLOY_SHA" || true');
    const repair = workflow.indexOf('node scripts/arizona_radar/restore_local_articles_runtime.cjs');
    const smoke = workflow.indexOf('if ! npm run smoke:dev; then');

    expect(wait).toBeGreaterThan(-1);
    expect(repair).toBeGreaterThan(wait);
    expect(smoke).toBeGreaterThan(repair);
    expect(workflow).toContain('export GENERATED_LOCAL_ARTICLES_PATH="$runtime_data_root/src/data/generated-local-articles.json"');
  });
});

describe('Deploy Dev smoke scope', () => {
  it('checks only dev.chinesearizona.com, because the city domains are served by production', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const skip = workflow.indexOf('export SMOKE_SKIP_PUBLIC_DOMAINS=1');

    expect(skip).toBeGreaterThan(-1);
    // Set before both the rollback smoke and the main smoke.
    expect(skip).toBeLessThan(workflow.indexOf('rollback_to_previous_sha() {'));
    expect(skip).toBeLessThan(workflow.indexOf('if ! npm run smoke:dev; then'));
  });
});

describe('Deploy Dev stale runs (#616)', () => {
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  const gateStart = workflow.indexOf('\n  gate:\n');
  const deployStart = workflow.indexOf('\n  deploy:\n');
  const gate = workflow.slice(gateStart, deployStart);
  const deploy = workflow.slice(deployStart);

  function freshnessScript() {
    const step = gate.slice(gate.indexOf('- name: Check deploy freshness'));
    const body = step.slice(step.indexOf('run: |\n') + 'run: |\n'.length);
    return body
      .split('\n')
      .map((line) => line.replace(/^ {10}/, ''))
      .join('\n');
  }

  function runFreshness(env: { EVENT_NAME: string; INPUT_SHA?: string; DEPLOY_SHA: string; mainSha: string }) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-dev-freshness-'));
    const bin = path.join(dir, 'bin');
    fs.mkdirSync(bin);
    // Stand-in for `git ls-remote origin refs/heads/main`.
    fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\nprintf '%s\\trefs/heads/main\\n' "${env.mainSha}"\n`, { mode: 0o755 });
    const output = path.join(dir, 'output');
    fs.writeFileSync(output, '');
    const result = spawnSync('bash', ['-c', freshnessScript()], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        EVENT_NAME: env.EVENT_NAME,
        INPUT_SHA: env.INPUT_SHA ?? '',
        DEPLOY_SHA: env.DEPLOY_SHA,
        GITHUB_OUTPUT: output,
      },
    });
    const written = fs.readFileSync(output, 'utf8');
    fs.rmSync(dir, { recursive: true, force: true });
    return { status: result.status, written };
  }

  it('has no workflow-level concurrency group a run would join before it knows it is stale', () => {
    expect(gateStart).toBeGreaterThan(-1);
    expect(deployStart).toBeGreaterThan(gateStart);
    expect(workflow.slice(0, workflow.indexOf('\njobs:\n'))).not.toMatch(/^concurrency:/m);
    expect(workflow).not.toContain('cancel-in-progress: true');
  });

  it('decides freshness and the verified-main gate in a job outside any concurrency group', () => {
    expect(gate).not.toContain('concurrency:');
    expect(gate).toContain("if: github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success'");
    expect(gate).toContain('- name: Check deploy SHA is verified main');
    expect(gate).toContain('- name: Check deploy freshness');
    expect(gate).toContain('deploy: ${{ steps.freshness.outputs.deploy }}');
    expect(gate).not.toContain('secrets.');
  });

  it('lets only a fresh run join the deploy-dev group, and never cancels a deploy in progress', () => {
    expect(deploy).toContain('needs: gate');
    expect(deploy).toContain("if: needs.gate.outputs.deploy == 'true'");
    expect(deploy).toContain(
      "group: ${{ needs.gate.outputs.deploy == 'true' && 'deploy-dev' || format('deploy-dev-skipped-{0}', github.run_id) }}"
    );
    expect(deploy).toContain('cancel-in-progress: false');
    expect(deploy.indexOf('concurrency:')).toBeLessThan(deploy.indexOf('steps:'));
    // Deploy Prod finds the dev deploy by this step name.
    expect(deploy).toContain('- name: Deploy exact SHA to VPS');
    expect(deploy).toContain('run: npm run verify');
    expect(deploy).not.toContain('steps.freshness');
  });

  it('marks a run stale when main has moved past its commit, and fresh when it is main', () => {
    const older = 'a'.repeat(40);
    const newest = 'b'.repeat(40);

    const stale = runFreshness({ EVENT_NAME: 'workflow_run', DEPLOY_SHA: older, mainSha: newest });
    expect(stale.status).toBe(0);
    expect(stale.written).toBe('deploy=false\n');

    const fresh = runFreshness({ EVENT_NAME: 'workflow_run', DEPLOY_SHA: newest, mainSha: newest });
    expect(fresh.status).toBe(0);
    expect(fresh.written).toBe('deploy=true\n');

    // A manual run given an exact sha deploys it on purpose (for example a rollback).
    const manual = runFreshness({ EVENT_NAME: 'workflow_dispatch', INPUT_SHA: older, DEPLOY_SHA: older, mainSha: newest });
    expect(manual.status).toBe(0);
    expect(manual.written).toBe('deploy=true\n');
  });
});
