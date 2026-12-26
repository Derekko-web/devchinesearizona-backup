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

describe('Deploy Dev activation and recovery', () => {
  // Exercise the actual workflow shell. Only the selector reads a synthetic
  // environment file. Every network, build, service and Git command is a stub.
  function rehearse(failure: string, same = false, pause = '') {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const start = workflow.indexOf('runtime_article_count() {');
    const finish = workflow.indexOf('\n          REMOTE', start);
    expect(start).toBeGreaterThan(0);
    expect(finish).toBeGreaterThan(start);
    const script = workflow.slice(start, finish).replace(/^ {10}/gm, '').replaceAll('/var/www', '"$TEST_ROOT"');
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-dev-settings-')));
    try {
      const web = path.join(root, 'dev.chinesearizona.com', 'web');
      const loop = path.join(root, 'ops', 'closed-loop');
      fs.mkdirSync(loop, { recursive: true });
      for (const script of ['collect-dev-signals.mjs', 'prod-signals.mjs']) {
        fs.copyFileSync(path.resolve('..', '..', 'ops', 'closed-loop', script), path.join(loop, script));
      }
      if (failure === 'file-public') fs.writeFileSync(path.join(loop, '.env'), " CLOSED_LOOP_PROD_SCOPE = 'public'\n");
      const collection = path.join(root, 'collected');
      const settings = 'scripts/directory/release-settings.mjs';
      fs.mkdirSync(path.dirname(path.join(web, settings)), { recursive: true });
      fs.copyFileSync(path.join(process.cwd(), settings), path.join(web, settings));
      for (const file of ['.next/BUILD_ID', 'node_modules/next/dist/bin/next', 'ecosystem.config.cjs']) {
        fs.mkdirSync(path.dirname(path.join(web, file)), { recursive: true });
        fs.writeFileSync(path.join(web, file), 'synthetic');
      }
      const approved = failure === 'same-ok' ? 'DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=85'
        : 'DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200';
      fs.writeFileSync(path.join(web, '.env.local'), approved);
      const records = path.join(root, 'runtime', 'directory-releases');
      fs.mkdirSync(records, { recursive: true });
      const old = 'a'.repeat(40);
      const target = 'b'.repeat(40);
      const prior = path.join(records, old + '.json');
      const candidate = path.join(records, target + '.json');
      const pending = path.join(records, '.dev-activation');
      const runtimeArticles = path.join(root, 'runtime', 'src', 'data', 'generated-local-articles.json');
      fs.mkdirSync(path.dirname(runtimeArticles), { recursive: true });
      fs.writeFileSync(runtimeArticles, '[{}]');
      fs.mkdirSync(path.join(web, 'src', 'data'), { recursive: true });
      fs.writeFileSync(path.join(web, 'src', 'data', 'generated-local-articles.json'), '[]');
      const log = path.join(root, 'log');
      const legacy = failure.startsWith('legacy');
      if (legacy) fs.renameSync(path.join(web, settings), path.join(root, 'selector'));
      else if (failure !== 'missing-record') {
        fs.writeFileSync(prior, JSON.stringify({ source: 'snapshot', mode: 'snapshot', minimum: '85' }));
      }
      fs.writeFileSync(path.join(root, 'head'), old);
      fs.writeFileSync(path.join(root, 'serving'), old);
      const stubs = `
        set -euo pipefail
        previous_sha="$(cat "$TEST_ROOT/head")"
        generated_data_paths=(dev.chinesearizona.com/web/src/data/generated-local-articles.json)
        runtime_data_root="$TEST_ROOT/runtime"
        git() {
          if [ "$1" = rev-parse ]; then
            if [ "$2" = HEAD ]; then cat "$TEST_ROOT/head"; else echo tip; fi
          elif [ "$1" = ls-tree ]; then
            if [ "$LEGACY" != yes ] || [ "$3" != "$OLD" ]; then echo "$5"; fi
          elif [ "$1" = status ] && { [ "$FAILURE" = dirty ] || [ -f "$TEST_ROOT/changed" ]; }; then
            echo ' M unrelated-file'
          elif [ "$1" = checkout ]; then
            if [ "$4" = "$OLD" ] && [ "$FAILURE" = checkout ]; then return 1; fi
            if [ "$4" = "$OLD" ] && [ "$FAILURE" = stale-head ]; then return 0; fi
            echo "$4" > "$TEST_ROOT/head"
            if [ "$4" = "$OLD" ]; then
              # A restored release without public-only monitoring support.
              : > "$TEST_ROOT/ops/closed-loop/collect-dev-signals.mjs"
              : > "$TEST_ROOT/ops/closed-loop/prod-signals.mjs"
            fi
            if [ "$LEGACY" = yes ]; then
              local selector=dev.chinesearizona.com/web/scripts/directory/release-settings.mjs
              if [ "$4" = "$OLD" ]; then rm "$selector"; else cp "$TEST_ROOT/selector" "$selector"; fi
            fi
          fi
          return 0
        }
        label() { if [ "$GIT_SHA" = "$OLD" ]; then echo old; else echo new; fi; }
        log_settings() {
          echo "$1 $GIT_SHA $NEXT_DEPLOYMENT_ID $SMOKE_EXPECTED_GIT_SHA $DIRECTORY_SOURCE $SMOKE_EXPECTED_DIRECTORY_MODE $SMOKE_MIN_DIRECTORY_COUNT" >> "$TEST_ROOT/log"
        }
        node() {
          if [ "$1" = -e ] && [ "$3" = http://127.0.0.1:3002/api/health ]; then
            SERVING="$(cat "$TEST_ROOT/serving")" command node -e '
              globalThis.fetch = async () => ({ status: process.env.LEGACY === "yes" ? 503 : 200,
                json: async () => ({ gitSha: process.env.SERVING }) });
            '"$2" "health" "\${4-}"
            return
          fi
          if [ "$1" = -e ] && [ "$3" = "$TEST_ROOT/runtime/src/data/generated-local-articles.json" ]; then
            command node "$@"; return
          fi
          if [ "$1" = scripts/directory/release-settings.mjs ]; then command node "$@"; return; fi
          if [ "$1" = scripts/directory/check-release.mjs ]; then
            log_settings probe
            [ "$FAILURE" != "$(label)-probe" ] || return 1
          fi
          return 0
        }
        pm2() {
          log_settings "$1"
          if [ "$1" = startOrReload ]; then echo "$GIT_SHA" > "$TEST_ROOT/serving"; fi
        }
        npm() {
          if [ "$1" = run ] && [ "$2" = loop:collect ]; then label >> "$TEST_ROOT/collected"; fi
          if [ "$1" = ci ] && [ "$FAILURE" = "$(label)-ci" ]; then return 1; fi
          if [ "$1" = run ] && [ "$2" = build ]; then
            log_settings build
            if [ "$FAILURE" = late-dirty ]; then touch "$TEST_ROOT/changed"; fi
            [ "$FAILURE" != "$(label)-build" ] || return 1
          fi
          if [ "$1" = run ] && [ "$2" = smoke:dev ]; then
            log_settings smoke
            [ "$FAILURE" = success ] || [ "$GIT_SHA" = "$OLD" ] || return 1
            [ "$FAILURE" != old-smoke ] || return 1
          fi
          return 0
        }
      `;
      const run = (body: string, step: string, deploy: string) => spawnSync('bash', ['-c', stubs + '\n' + body], {
        cwd: root, encoding: 'utf8', timeout: 4500,
        env: { NODE_ENV: 'production', PATH: process.env.PATH, TEST_ROOT: root,
          DEPLOY_SHA: deploy, FAILURE: step, OLD: old, LEGACY: legacy ? 'yes' : 'no',
          ...(step === 'public' ? { CLOSED_LOOP_PROD_SCOPE: 'public' } : {}),
          DIRECTORY_SOURCE: 'database', SMOKE_EXPECTED_DIRECTORY_MODE: 'database', SMOKE_MIN_DIRECTORY_COUNT: '1' },
      });
      if (pause) {
        const cut = script.indexOf(pause);
        expect(cut).toBeGreaterThan(0);
        const first = run(script.slice(0, cut) + 'exit 91\n' + script.slice(cut), 'smoke', target);
        expect(first.status, first.stderr).toBe(91);
        expect(fs.readFileSync(pending, 'utf8')).toContain(old + ' ' + target);
        fs.rmSync(log, { force: true });
        if (failure === 'corrupt') fs.appendFileSync(pending, 'extra\n');
        if (failure === 'no-attempt') fs.unlinkSync(pending);
        if (failure === 'missing-prior') fs.unlinkSync(prior);
        if (failure === 'missing-runtime') fs.unlinkSync(runtimeArticles);
        if (failure === 'changed-prior') fs.appendFileSync(prior, ' ');
        if (failure === 'missing-candidate') fs.unlinkSync(candidate);
        if (failure === 'drift') fs.writeFileSync(path.join(web, '.env.local'), 'DIRECTORY_SOURCE=snapshot\n');
        if (failure === 'unknown') fs.writeFileSync(path.join(root, 'serving'), 'unknown');
        if (failure === 'different') fs.writeFileSync(path.join(root, 'serving'), 'd'.repeat(40));
      }
      const deploy = failure === 'new-target' ? 'c'.repeat(40) : same ? old : target;
      const result = run(script, failure, deploy);
      const lines = fs.existsSync(log)
        ? fs.readFileSync(log, 'utf8').trimEnd().replaceAll(old, 'old').replaceAll(target, 'new').split('\n')
        : [];
      if (!legacy && !['missing-record', 'missing-prior'].includes(failure)) {
        expect(JSON.parse(fs.readFileSync(prior, 'utf8'))).toEqual({ source: 'snapshot', mode: 'snapshot', minimum: '85' });
      }
      if (failure === 'missing-runtime') expect(fs.existsSync(runtimeArticles)).toBe(false);
      const collected = fs.existsSync(collection) ? fs.readFileSync(collection, 'utf8').trim().split('\n') : [];
      return { ...result, lines, collected, pending: fs.existsSync(pending) };
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }

  it('validates the assembled release before PM2 and saves only after smoke', () => {
    const run = rehearse('success');
    expect(run.status, run.stderr).toBe(0);
    expect(run.lines).toEqual(['build', 'probe', 'startOrReload', 'smoke', 'save']
      .map((step) => step + ' new new new local local 200'));
  });

  it('uses the approved dev source, floor and SHA throughout automatic recovery', () => {
    const run = rehearse('smoke');
    expect(run.status, run.stderr).toBe(1);
    expect(run.collected).toEqual(['new', 'old']);
    expect(run.lines).toEqual([
      ...['build', 'probe', 'startOrReload', 'smoke'].map((step) => step + ' new new new local local 200'),
      ...['build', 'probe', 'startOrReload', 'smoke', 'save'].map((step) => step + ' old old old snapshot snapshot 85'),
    ]);
  });

  it.each(['public', 'file-public'])(
    'requires smoke but prevents a restored legacy collector from syncing private issues in %s scope', failure => {
      const run = rehearse(failure);
      expect(run.status).toBe(1);
      expect(run.lines).toContain('smoke old old old snapshot snapshot 85');
      expect(run.collected).toEqual(['new']);
      expect(run.stderr).toContain('Public production smoke is still required');
    });

  it.each(['checkout', 'stale-head', 'old-ci', 'old-build', 'old-probe'])(
    'stops before restarting an incomplete rollback after %s fails', (failure) => {
      const run = rehearse(failure);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('Rollback failed');
      expect(run.lines).not.toContain('startOrReload old old old snapshot snapshot 85');
      expect(run.lines.some((line) => line.startsWith('save '))).toBe(false);
    }
  );

  it.each(['new-ci', 'new-build', 'new-probe', 'missing-record'])(
    'leaves PM2 alone after a failed initial %s', (failure) => {
      const run = rehearse(failure);
      expect(run.status).toBe(1);
      expect(run.lines.some((line) => /^(startOrReload|save) /.test(line))).toBe(false);
      if (failure === 'missing-record') expect(run.lines).toEqual([]);
    }
  );

  it('stops on a new working tree edit during the build without forcing a reset or restart', () => {
    const run = rehearse('late-dirty');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('dirty VPS working tree');
    expect(run.lines).toEqual(['build new new new local local 200']);
    expect(run.pending).toBe(true);
  });

  it('never persists an unsuccessful recovery', () => {
    const run = rehearse('old-smoke');
    expect(run.stderr).toContain('Rollback failed');
    expect(run.lines.at(-1)).toBe('smoke old old old snapshot snapshot 85');
  });

  it('only rechecks an unchanged SHA and refuses changed settings before rebuilding', () => {
    const changed = rehearse('same-conflict', true);
    expect(changed.status).toBe(1);
    expect(changed.lines).toEqual([]);
    const same = rehearse('same-ok', true);
    expect(same.status, same.stderr).toBe(0);
    expect(same.lines).toEqual(['probe old old old snapshot snapshot 85', 'smoke old old old snapshot snapshot 85']);
  });

  const beforePM2 = 'if [ "$serving_sha" != "$DEPLOY_SHA" ]';
  it.each([
    ['after checkout before a release record', 'directory_release_settings prepare "$DEPLOY_SHA"', true],
    ['after recording before the activation checkpoint', 'save_attempt activating', true],
    ['after the activation checkpoint', beforePM2, false],
  ] as const)('recovers the same target %s', (_, pause, rebuild) => {
    const run = rehearse('success', false, pause);
    expect(run.status, run.stderr).toBe(0);
    expect(run.lines).toEqual([...(rebuild ? ['build'] : []), 'probe', 'startOrReload', 'smoke', 'save']
      .map((step) => step + ' new new new local local 200'));
    expect(run.pending).toBe(false);
  });

  it('finishes smoke and persistence if the candidate already took over', () => {
    const run = rehearse('success', false, 'wait_for_app_ready "$DEPLOY_SHA" || return 1');
    expect(run.status, run.stderr).toBe(0);
    expect(run.lines).toEqual(['probe', 'smoke', 'save'].map((step) => step + ' new new new local local 200'));
    expect(run.pending).toBe(false);
  });

  it('uses the original selector, not the interrupted checkout, if the retry fails smoke', () => {
    const run = rehearse('smoke', false, beforePM2);
    expect(run.status).toBe(1);
    expect(run.lines.slice(-5)).toEqual(['build', 'probe', 'startOrReload', 'smoke', 'save']
      .map((step) => step + ' old old old snapshot snapshot 85'));
    expect(run.pending).toBe(false);
  });

  it('recognizes a legacy hosted 503 and restores the old build without fabricating a selector', () => {
    const run = rehearse('legacy-smoke', false, beforePM2);
    expect(run.status).toBe(1);
    expect(run.lines.some(line => line === 'startOrReload old old old   ')).toBe(true);
    expect(run.lines.at(-1)).toBe('save old old old');
    expect(run.pending).toBe(false);
  });

  it.each(['corrupt', 'no-attempt', 'missing-prior', 'changed-prior', 'missing-candidate',
    'missing-runtime', 'drift', 'dirty', 'new-target', 'unknown', 'different'])(
    'stops a pending activation before rebuilding or reloading on %s', (failure) => {
      const run = rehearse(failure, false, beforePM2);
      expect(run.status).toBe(1);
      expect(run.lines).toEqual([]);
      expect(run.pending).toBe(failure !== 'no-attempt');
    });

  it.each(['git checkout --force --detach "$previous_sha"', 'wait_for_app_ready "$previous_sha" || return 1'])(
    'completes an interrupted rollback before permitting any later attempt at %s', (pause) => {
      const run = rehearse('success', false, pause);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('Recovered the previous checkout');
      expect(run.lines).toEqual(['build', 'probe', 'startOrReload', 'smoke', 'save']
        .map((step) => step + ' old old old snapshot snapshot 85'));
      expect(run.pending).toBe(false);
    });

  it('verifies the checkout and waits for the pinned SHA before both smokes', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    expect(workflow).toContain('previous_sha="$(git rev-parse HEAD)"');
    expect(workflow).toContain('git checkout --force -B main "$previous_sha" || return 1');
    expect(workflow).toContain('git checkout --force --detach "$previous_sha" || return 1');
    expect(workflow).toContain('app_health_url="http://127.0.0.1:3002/api/health"');
    expect(workflow).toContain('body && body.gitSha === expected');
    for (const target of ['previous_sha', 'DEPLOY_SHA']) {
      const wait = workflow.indexOf('wait_for_app_ready "$' + target + '" || return 1');
      expect(wait).toBeGreaterThan(workflow.lastIndexOf('pm2 startOrReload', wait));
      expect(workflow.indexOf('npm run smoke:dev', wait)).toBeGreaterThan(wait);
    }
  });
});


describe('Deploy Dev build hygiene', () => {
  it('clears stale next dev types before every VPS build', () => {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const lines = workflow.split('\n').map((line) => line.trim());
    const buildLines = lines.flatMap((line, index) => (line === 'npm run build || return 1' ? [index] : []));

    // One build for the deploy, one for the rollback.
    expect(buildLines).toHaveLength(2);
    for (const buildLine of buildLines) {
      const preceding = lines.slice(Math.max(0, buildLine - 3), buildLine);
      expect(preceding).toContain('rm -rf .next/dev || return 1');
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

  // No real checkout. Feed synthetic porcelain status into the workflow,
  // exercise the real file checks and capture exactly which paths it resets.
  function migration(scenario: string) {
    const workflow = fs.readFileSync(workflowPath, 'utf8');
    const body = workflow.slice(workflow.indexOf('generated_data_paths=('),
      workflow.indexOf('directory_release_settings() {')).replace(/^ {10}/gm, '');
    const files = [...body.matchAll(/^  "(dev\.chinesearizona\.com\/web\/[^"]+\.json)"$/gm)].map(match => match[1]);
    expect(files).toHaveLength(8);
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dev-generated-')));
    const external = (file: string) => path.join(root, 'runtime', file.slice('dev.chinesearizona.com/web/'.length));
    const contents = (file: string, version: number) => JSON.stringify(file.endsWith('/store.json')
      ? { articles: [{ version }] } : file.endsWith('-articles.json') ? [{ version }]
        : { sourcePostCount: version, importedArticleCount: version });
    try {
      const dirty = scenario === 'all' ? files : [files[5]];
      for (const [index, file] of files.entries()) {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.mkdirSync(path.dirname(external(file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), contents(file, 1));
        if (scenario === 'all' ? index % 2 === 0 : index !== 5) {
          fs.writeFileSync(external(file), contents(file, scenario === 'all' ? 1 : 2));
        }
      }
      const extra = ['conflict', 'empty', 'bad-json', 'staged', 'deleted', 'link'].includes(scenario);
      const articles = files[6];
      const source = path.join(root, articles);
      if (scenario === 'bad-json') fs.writeFileSync(source, '{');
      if (scenario === 'empty') fs.writeFileSync(source, '[]');
      if (scenario === 'link') {
        fs.unlinkSync(source);
        fs.symlinkSync(external(articles), source);
      }
      const changes = dirty.map(file => ' M ' + file);
      if (extra) changes.push((scenario === 'staged' ? 'M  ' : scenario === 'deleted' ? ' D ' : ' M ') + articles);
      if (scenario === 'unrelated') changes.push('?? other.txt');
      const result = spawnSync('bash', ['-c', String.raw`
        set -euo pipefail
        runtime_data_root="$PWD/runtime"
        git() {
          case "$1" in
            status) printf '%s\n' "$CHANGES" ;;
            diff) if [ "$SCENARIO" = mode ]; then echo 'mode change'; fi ;;
            checkout) shift 2; printf '%s\n' "$@" > reset ;;
            *) exit 2 ;;
          esac
        }
        ` + body + '\nchanged=()\ncheck_generated_changes\nmigrate_generated_data "${changed[@]}"'], {
          cwd: root, encoding: 'utf8', env: { NODE_ENV: 'production', PATH: process.env.PATH, CHANGES: changes.join('\n'), SCENARIO: scenario },
        });
      const reset = path.join(root, 'reset');
      expect(fs.existsSync(reset)).toBe(result.status === 0);
      if (result.status === 0) expect(fs.readFileSync(reset, 'utf8').trim().split('\n')).toEqual(dirty);
      for (const file of files) {
        if (file === files[5] && result.status !== 0) {
          expect(fs.existsSync(external(file))).toBe(false);
        } else {
          expect(fs.readFileSync(external(file), 'utf8')).toBe(contents(file, dirty.includes(file) ? 1 : 2));
        }
      }
      return result;
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }

  it.each(['all', 'one'])('preserves identical or missing targets and resets only changed paths (%s)', scenario => {
    const run = migration(scenario);
    expect(run.status, run.stderr).toBe(0);
  });

  it.each(['conflict', 'empty', 'bad-json', 'staged', 'deleted', 'link', 'unrelated', 'mode'])(
    'leaves all eight paths untouched on %s before any reset', scenario => {
      const run = migration(scenario);
      expect(run.status).toBe(1);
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
    const wait = workflow.indexOf('wait_for_app_ready "$DEPLOY_SHA" || return 1');
    const repair = workflow.indexOf('node scripts/arizona_radar/restore_local_articles_runtime.cjs');
    const smoke = workflow.indexOf('npm run smoke:dev', repair);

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
    expect(skip).toBeLessThan(workflow.indexOf('npm run smoke:dev'));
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
