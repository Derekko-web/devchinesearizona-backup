import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const repoRoot = path.join(process.cwd(), '..', '..');
const scriptPath = path.join(repoRoot, 'ops', 'deploy-prod', 'deploy-prod.sh');
const workflowPath = path.join(repoRoot, '.github', 'workflows', 'deploy-prod.yml');
const devWorkflowPath = path.join(repoRoot, '.github', 'workflows', 'deploy-dev.yml');
const ecosystemPath = path.join(repoRoot, 'chinesearizona.com', 'main-ecosystem.config.cjs');
const gitignorePath = path.join(repoRoot, '.gitignore');
const readmePath = path.join(process.cwd(), 'README.md');

const LEGACY = 'legacy-20260517';

// Stand-ins for the VPS tools. pm2 "start" records which folder `current`
// resolves to and the GIT_SHA it was given; curl answers from that record.
const stubs: Record<string, string> = {
  mktemp: `#!/usr/bin/env bash
if [ "\${FAIL_RECOVERY_RECORD:-}" = yes ] && [[ "$1" == *"/.rollback."* ]]; then exit 1; fi
exec /usr/bin/mktemp "$@"
`,
  flock: '#!/usr/bin/env bash\nexit "${FLOCK_STATUS:-0}"\n',
  npm: `#!/usr/bin/env bash
echo "npm $* sha=\${SMOKE_EXPECTED_GIT_SHA:-\${GIT_SHA:-}} base=\${SMOKE_BASE_URL:-} skip=\${SMOKE_SKIP_PUBLIC_DOMAINS:-} storage=\${RADAR_STORAGE_MODE:-unset} source=\${DIRECTORY_SOURCE:-default} mode=\${SMOKE_EXPECTED_DIRECTORY_MODE:-default} floor=\${SMOKE_MIN_DIRECTORY_COUNT:-default}" >> "$STUB_LOG"
case "$1 \${2:-}" in
  "ci "*) mkdir -p node_modules/next/dist/bin; touch node_modules/next/dist/bin/next ;;
  "run build")
    if [ "$(basename "$PWD")" = "\${FAIL_BUILD_SHA:-none}" ]; then exit 1; fi
    mkdir -p .next; echo synthetic > .next/BUILD_ID ;;
  "run smoke:dev")
    if [ "$SMOKE_CITY_ROUTING" = separate ]; then
      echo "pins $SMOKE_AUSTIN_GIT_SHA $SMOKE_LOS_ANGELES_GIT_SHA $SMOKE_SF_BAY_GIT_SHA" >> "$STUB_LOG"
    fi
    if [ "$SMOKE_EXPECTED_GIT_SHA" = "\${FAIL_SMOKE_SHA:-none}" ]; then exit 1; fi ;;
esac
exit 0
`,
  pm2: `#!/usr/bin/env bash
echo "pm2 $*" >> "$STUB_LOG"
case "$1" in
  describe) [ -f "$PM2_STATE" ]; exit $? ;;
  delete)
    if [ -f "$PROD_ROOT/shared/.pending-rollback" ]; then
      echo "before delete $(cat "$PROD_ROOT/shared/.pending-rollback")" >> "$STUB_LOG"
    fi
    rm -f "$PM2_STATE" ;;
  start)
    if [ "\${GIT_SHA:-}" = "\${FAIL_START_SHA:-none}" ]; then exit 1; fi
    echo "running source=\${DIRECTORY_SOURCE:-default} id=\${NEXT_DEPLOYMENT_ID:-none}" >> "$STUB_LOG"
    printf '%s %s\\n' "$(cd -P "$PROD_ROOT/current" && pwd -P)" "\${GIT_SHA:-}" > "$PM2_STATE" ;;
  save) if [ "\${GIT_SHA:-}" = "\${FAIL_SAVE_SHA:-none}" ]; then exit 1; fi ;;
esac
exit 0
`,
  curl: `#!/usr/bin/env bash
state="$(cat "$PM2_STATE" 2>/dev/null || true)"
dir="\${state% *}"
sha="\${state##* }"
if [[ " $* " == *" -w "* ]]; then
  if [ -n "$state" ]; then printf 200; else printf 000; fi
  exit 0
fi
if [ -n "$sha" ] && [ -d "$dir/.next" ]; then printf '{"gitSha":"%s"}' "$sha"; fi
exit 0
`,
};

let tmp: string;
let repoDir: string;
let prodRoot: string;
let runtimeRoot: string;
let binDir: string;
let logFile: string;
let stateFile: string;
let shas: string[];

function git(args: string[]) {
  return execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], {
    cwd: repoDir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_AUTHOR_NAME: 'test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'test',
    },
  }).trim();
}

function writeFile(file: string, content: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function commit(label: string) {
  const web = path.join(repoDir, 'dev.chinesearizona.com', 'web');
  writeFile(path.join(web, 'package.json'), JSON.stringify({ label, name: 'web' }));
  writeFile(path.join(web, 'data', 'sites', 'austin', 'radar-runtime', 'store.json'), `{"label":"${label}"}`);
  writeFile(path.join(web, 'src', 'data', 'generated-local-articles.json'), `[{"slug":"${label}"}]`);
  writeFile(
    path.join(web, 'scripts', 'arizona_radar', 'restore_local_articles_runtime.cjs'),
    fs.readFileSync(path.join(process.cwd(), 'scripts', 'arizona_radar', 'restore_local_articles_runtime.cjs'), 'utf8')
  );
  writeFile(path.join(repoDir, 'chinesearizona.com', 'main-ecosystem.config.cjs'), `// ${label}\n`);
  git(['add', '-A']);
  git(['commit', '-q', '-m', label]);
  return git(['rev-parse', 'HEAD']);
}

function releaseWithSettings(label: string) {
  const selector = 'scripts/directory/release-settings.mjs';
  writeFile(path.join(repoDir, 'dev.chinesearizona.com', 'web', selector),
    fs.readFileSync(path.join(process.cwd(), selector), 'utf8'));
  writeFile(path.join(repoDir, 'dev.chinesearizona.com', 'web', 'scripts/directory/check-release.mjs'), `
    import { appendFileSync } from 'node:fs';
    const { STUB_LOG, DIRECTORY_SOURCE, GIT_SHA, FAIL_CHECK_SHA } = process.env;
    appendFileSync(STUB_LOG, 'check ' + GIT_SHA + ' ' + DIRECTORY_SOURCE + '\\n');
    if (FAIL_CHECK_SHA === GIT_SHA) process.exit(1);
  `);
  return commit(label);
}

function run(args: string[], extraEnv: Record<string, string> = {}) {
  return spawnSync('bash', [scriptPath, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      PM2_STATE: stateFile,
      PROD_READY_ATTEMPTS: '2',
      PROD_READY_INTERVAL_SECONDS: '0',
      PROD_REPO_DIR: repoDir,
      PROD_ROOT: prodRoot,
      PROD_RUNTIME_DATA_ROOT: runtimeRoot,
      RADAR_STORAGE_MODE: 'file',
      STUB_LOG: logFile,
      VPS_BUILD_LOCK_FILE: path.join(tmp, 'build.lock'),
      ...extraEnv,
    },
  });
}

function deploy(sha: string, extraEnv: Record<string, string> = {}) {
  const result = run(['deploy', sha], extraEnv);
  expect(result.status, result.stderr).toBe(0);
  return result;
}

function link(name: string) {
  return fs.readlinkSync(path.join(prodRoot, name));
}

function pm2State() {
  const [dir, sha = ''] = fs.readFileSync(stateFile, 'utf8').trim().split(' ');
  return { dir, sha };
}

function stubLog() {
  return fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
}

function release(name: string) {
  return path.join(prodRoot, 'releases', name);
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-prod-'));
  repoDir = path.join(tmp, 'repo');
  prodRoot = path.join(tmp, 'prod');
  runtimeRoot = path.join(tmp, 'runtime');
  binDir = path.join(tmp, 'bin');
  logFile = path.join(tmp, 'stub.log');
  stateFile = path.join(tmp, 'pm2-state');

  fs.mkdirSync(repoDir, { recursive: true });
  git(['init', '-q']);
  shas = ['one', 'two', 'three', 'four'].map(commit);

  writeFile(path.join(prodRoot, 'app', '.env.local'), 'NEXT_PUBLIC_SITE_URL=https://chinesearizona.com\n');
  writeFile(path.join(prodRoot, 'app', 'node_modules', 'next', 'dist', 'bin', 'next'), '');
  // pm2 is serving the hand-copied app, as it does today.
  writeFile(stateFile, `${fs.realpathSync(path.join(prodRoot, 'app'))} \n`);

  for (const [name, body] of Object.entries(stubs)) {
    writeFile(path.join(binDir, name), body);
    fs.chmodSync(path.join(binDir, name), 0o755);
  }
});

afterEach(() => {
  fs.rmSync(tmp, { force: true, recursive: true });
});

describe('deploy-prod.sh deploy', () => {
  it('serves the new release and keeps the old app folder as the rollback target', () => {
    deploy(shas[0]);

    expect(link('current')).toBe(`releases/${shas[0]}`);
    expect(link('previous')).toBe(`releases/${LEGACY}`);
    expect(fs.readlinkSync(release(LEGACY))).toBe('../app');
    expect(fs.existsSync(path.join(prodRoot, 'app', '.env.local'))).toBe(true);
    expect(fs.readFileSync(path.join(prodRoot, 'shared', '.env.local'), 'utf8')).toContain(
      'https://chinesearizona.com'
    );
    expect(fs.readlinkSync(path.join(release(shas[0]), '.env.local'))).toBe(
      path.join(prodRoot, 'shared', '.env.local')
    );
    expect(fs.readFileSync(path.join(prodRoot, 'shared', 'main-ecosystem.config.cjs'), 'utf8')).toBe(
      '// one\n'
    );
    expect(
      fs.readFileSync(path.join(runtimeRoot, 'data', 'sites', 'austin', 'radar-runtime', 'store.json'), 'utf8')
    ).toBe('{"label":"one"}');

    expect(pm2State()).toEqual({ dir: fs.realpathSync(release(shas[0])), sha: shas[0] });
    const log = stubLog();
    expect(log).toContain(`npm run build sha=${shas[0]} base= skip= storage=unset`);
    expect(log).toContain('pm2 delete main-chinesearizona');
    expect(log).toContain(
      `pm2 start ${path.join(prodRoot, 'shared', 'main-ecosystem.config.cjs')} --only main-chinesearizona`
    );
    expect(log).toContain(`npm run smoke:dev sha=${shas[0]} base=https://chinesearizona.com skip=1`);
  });

  it('also smoke checks the city domains once they point at the production app', () => {
    const citySite = path.join(tmp, 'chineseaustin.com.conf');
    writeFile(citySite, 'location / {\n    proxy_pass http://127.0.0.1:3000;\n}\n');

    deploy(shas[0], { PROD_CITY_NGINX_SITE: citySite });

    expect(stubLog()).toContain(`npm run smoke:dev sha=${shas[0]} base=https://chinesearizona.com skip=0`);
  });

  it('skips the city domains while they still point at the dev app', () => {
    const citySite = path.join(tmp, 'chineseaustin.com.conf');
    writeFile(citySite, 'location / {\n    proxy_pass http://127.0.0.1:3002;\n}\n');

    deploy(shas[0], { PROD_CITY_NGINX_SITE: citySite });

    expect(stubLog()).toContain(`npm run smoke:dev sha=${shas[0]} base=https://chinesearizona.com skip=1`);
  });

  it('does not overwrite runtime data that already exists', () => {
    writeFile(path.join(runtimeRoot, 'data', 'sites', 'austin', 'radar-runtime', 'store.json'), 'live');

    deploy(shas[0]);

    expect(
      fs.readFileSync(path.join(runtimeRoot, 'data', 'sites', 'austin', 'radar-runtime', 'store.json'), 'utf8')
    ).toBe('live');
  });

  it('repairs a runtime article list that an older build overwrote with the radar store', () => {
    const articlesPath = path.join(runtimeRoot, 'src', 'data', 'generated-local-articles.json');
    writeFile(articlesPath, '{"version":1,"articles":[],"runs":[]}');

    deploy(shas[0]);

    expect(JSON.parse(fs.readFileSync(articlesPath, 'utf8'))).toEqual([{ slug: 'one' }]);
  });

  it('switches back to the release that was live when smoke fails', () => {
    deploy(shas[0]);

    const result = run(['deploy', shas[1]], { FAIL_SMOKE_SHA: shas[1] });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`Deploy of ${shas[1]} failed.`);
    expect(link('current')).toBe(`releases/${shas[0]}`);
    expect(link('previous')).toBe(`releases/${LEGACY}`);
    expect(pm2State()).toEqual({ dir: fs.realpathSync(release(shas[0])), sha: shas[0] });
    expect(fs.readFileSync(path.join(prodRoot, 'shared', 'main-ecosystem.config.cjs'), 'utf8')).toBe(
      '// one\n'
    );
  });

  it('leaves the live site alone when the build fails', () => {
    deploy(shas[0]);
    const startsBefore = stubLog().split('pm2 start').length;

    const result = run(['deploy', shas[1]], { FAIL_BUILD_SHA: shas[1] });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('The live site was not touched.');
    expect(link('current')).toBe(`releases/${shas[0]}`);
    expect(fs.existsSync(release(shas[1]))).toBe(false);
    expect(stubLog().split('pm2 start').length).toBe(startsBefore);
  });

  it('reuses a release that is already built', () => {
    deploy(shas[0]);
    deploy(shas[0]);

    expect(stubLog().match(/^npm ci/gm)).toHaveLength(1);
    expect(stubLog().match(/^pm2 start/gm)).toHaveLength(1);
    expect(stubLog().match(/^npm run smoke:dev/gm)).toHaveLength(2);
    expect(link('current')).toBe(`releases/${shas[0]}`);
    expect(link('previous')).toBe(`releases/${LEGACY}`);
  });

  it('never clears an incomplete folder that is still serving', () => {
    deploy(shas[0]);
    const before = stubLog();
    fs.unlinkSync(path.join(release(shas[0]), '.deploy-complete'));
    const result = run(['deploy', shas[0]]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('lacks its build marker');
    expect(stubLog()).toBe(before);
    expect(fs.existsSync(path.join(release(shas[0]), '.next', 'BUILD_ID'))).toBe(true);
  });

  it('keeps the three newest releases plus current and previous', () => {
    for (const sha of shas) {
      deploy(sha);
    }

    const releases = fs.readdirSync(path.join(prodRoot, 'releases')).filter((name) => !name.startsWith('.'));
    expect(releases.sort()).toEqual([shas[1], shas[2], shas[3]].sort());
    expect(link('current')).toBe(`releases/${shas[3]}`);
    expect(link('previous')).toBe(`releases/${shas[2]}`);
    // Pruning the legacy link must not delete the app folder it pointed at.
    expect(fs.existsSync(path.join(prodRoot, 'app', '.env.local'))).toBe(true);
  });

  it('rejects anything but a full commit SHA', () => {
    const result = run(['deploy', 'abc123']);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('full 40-character commit SHA');
    expect(fs.existsSync(path.join(prodRoot, 'releases'))).toBe(false);
  });
});

describe('separate production city routes', () => {
  const routing = {
    SMOKE_CITY_ROUTING: 'separate',
    SMOKE_AUSTIN_GIT_SHA: 'b'.repeat(40),
    SMOKE_LOS_ANGELES_GIT_SHA: 'c'.repeat(40),
    SMOKE_SF_BAY_GIT_SHA: 'd'.repeat(40),
  };

  // Exercise the real planner with a local-only stand-in for every request.
  function compatible(label: string) {
    const runner = 'scripts/smoke-dev.mjs';
    const source = fs.readFileSync(path.join(process.cwd(), runner), 'utf8');
    writeFile(path.join(repoDir, 'dev.chinesearizona.com', 'web', runner), source + `
      globalThis.fetch = async (url) => {
        const check = pinnedCityChecks().find(c => c.origin + c.path === url);
        if (!check || process.env.FAIL_PEER === check.origin) throw new Error('unavailable');
        if (check.kind === 'redirect') {
          return new Response('', { status: 308, headers: { location: '/business' } });
        }
        return new Response('<html data-dpl-id="' + check.pinnedCitySha + '">' +
          check.requiredText.join(' ') + ' Showing 1-24 of 211</html>', {
            headers: { 'content-type': check.expectedContentType || 'text/html' }
          });
      };
    `);
    return releaseWithSettings(label);
  }

  it('rejects a pre-support primary, standby or legacy target without moving the live link', () => {
    const first = compatible('new runner');
    expect(run(['deploy', first], routing).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + LEGACY);
    deploy(shas[0]);
    expect(run(['deploy', first], routing).status).not.toBe(0);
    expect(pm2State().sha).toBe(shas[0]);
    deploy(first);
    const before = stubLog();
    expect(run(['rollback', shas[0]], routing).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + first);
    expect(stubLog()).toBe(before);
  });

  it('refuses incomplete, bypassed or unhealthy city checks before preparing a switch', () => {
    const first = compatible('primary');
    const second = compatible('candidate');
    deploy(first);
    const before = stubLog();
    const invalid: Record<string, string>[] = [
      { SMOKE_AUSTIN_GIT_SHA: '' }, { SMOKE_SKIP_PUBLIC_DOMAINS: '1' },
      { SMOKE_CITY_ROUTING: 'shared' }, { SMOKE_CITY_ROUTING: 'other' },
      { FAIL_PEER: 'https://chinesesfbay.com' },
    ];
    for (const extra of invalid) {
      expect(run(['deploy', second], { ...routing, ...extra }).status).not.toBe(0);
    }
    expect(stubLog()).toBe(before);
    expect(pm2State().sha).toBe(first);
    expect(fs.existsSync(path.join(prodRoot, 'shared', '.pending-rollback'))).toBe(false);
  });

  it('retains peer pins during activation, automatic recovery and protected rollback without nginx hints', () => {
    const first = compatible('primary');
    const second = compatible('candidate');
    deploy(first);
    expect(run(['deploy', second], { ...routing, FAIL_SMOKE_SHA: second }).status).not.toBe(0);
    expect(pm2State().sha).toBe(first);
    deploy(second, routing);
    const recovered = run(['rollback', first], routing);
    expect(recovered.status, recovered.stderr).toBe(0);
    expect(pm2State().sha).toBe(first);
    const log = stubLog().split('\n');
    const pins = 'pins ' + [routing.SMOKE_AUSTIN_GIT_SHA, routing.SMOKE_LOS_ANGELES_GIT_SHA, routing.SMOKE_SF_BAY_GIT_SHA].join(' ');
    expect(log.filter((line) => line === pins)).toHaveLength(4);
    const smokes = log.filter((line) => line.startsWith('npm run smoke:dev') && line.includes('skip=0'));
    expect(smokes.map((line) => line.split('sha=')[1].split(' ')[0])).toEqual([second, first, second, first]);
  });
});

describe('production directory release settings', () => {
  function approve(settings: string) {
    writeFile(path.join(prodRoot, 'shared', '.env.local'), settings);
  }

  function smokes() {
    return stubLog().split('\n').filter((line) => line.startsWith('npm run smoke:dev'));
  }

  it('keeps pre-gate releases compatible only when no new settings are requested', () => {
    deploy(shas[0]);
    approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
    expect(run(['deploy', shas[1]]).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + shas[0]);
    const qualified = releaseWithSettings('qualified');
    deploy(qualified);
    expect(run(['rollback']).status).toBe(0);
    expect(smokes().at(-1)).toContain('source=default mode=default floor=default');
  });

  it('uses the production release files, ignoring stale SSH settings and dev files', () => {
    const sha = releaseWithSettings('configured');
    writeFile(path.join(repoDir, 'dev.chinesearizona.com', 'web', '.env.local'), 'DIRECTORY_SOURCE=snapshot\n');
    approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
    deploy(sha, { DIRECTORY_SOURCE: 'snapshot', SMOKE_EXPECTED_DIRECTORY_MODE: 'snapshot', SMOKE_MIN_DIRECTORY_COUNT: '1' });
    expect(smokes()[0]).toContain('source=local mode=local floor=200');
    expect(stubLog()).toContain('running source=local id=' + sha);
    expect(stubLog()).toMatch(/npm run build .*source=local mode=local floor=200/);
    expect(JSON.parse(fs.readFileSync(path.join(runtimeRoot, 'directory-releases', sha + '.json'), 'utf8')))
      .toEqual({ source: 'local', mode: 'local', minimum: '200' });
  });

  it('refuses to activate a cached SHA after the approved configuration changes', () => {
    const sha = releaseWithSettings('cached');
    approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
    deploy(sha);
    const before = stubLog();
    approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=150\n');
    const result = run(['deploy', sha]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('The live site was not touched');
    expect(stubLog()).toBe(before);
    expect(link('current')).toBe('releases/' + sha);
  });

  it('uses the previous mode and floor on automatic recovery and manual rollback', () => {
    const first = releaseWithSettings('read-only');
    const second = releaseWithSettings('writable');
    approve('DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=175\n');
    deploy(first);
    approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
    const result = run(['deploy', second], { FAIL_SMOKE_SHA: second });
    expect(result.status).not.toBe(0);
    expect(link('current')).toBe('releases/' + first);
    expect(smokes()[1]).toContain('source=local mode=local floor=200');
    expect(smokes()[2]).toContain('source=snapshot mode=snapshot floor=175');
    expect(stubLog()).toContain('running source=snapshot id=' + first);

    deploy(second);
    expect(run(['rollback']).status).toBe(0);
    expect(smokes().at(-1)).toContain('source=snapshot mode=snapshot floor=175');
    expect(run(['rollback']).status).toBe(0);
    expect(smokes().at(-1)).toContain('source=local mode=local floor=200');
    expect(stubLog().match(/^npm run build/gm)).toHaveLength(2);
  });

  it.each(['snapshot', 'local'])('checks %s before switching a new or cached release', (mode) => {
    const sha = releaseWithSettings('candidate');
    approve('DIRECTORY_SOURCE=' + mode);
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = run(['deploy', sha], { FAIL_CHECK_SHA: sha });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('readiness failed');
      expect(link('current')).toBe('releases/' + LEGACY);
      expect(stubLog()).not.toContain('pm2 delete');
      expect(stubLog()).not.toContain('pm2 start');
    }
    expect(stubLog().match(/^check /gm)).toHaveLength(2);
    expect(stubLog().match(/^npm run build/gm)).toHaveLength(1);
  });

  it('leaves the current release untouched when the rollback target fails its probe or lacks a build', () => {
    const first = releaseWithSettings('first');
    const second = releaseWithSettings('second');
    approve('DIRECTORY_SOURCE=snapshot');
    deploy(first);
    deploy(second);
    const before = pm2State();
    expect(run(['rollback'], { FAIL_CHECK_SHA: first }).status).not.toBe(0);
    fs.unlinkSync(path.join(release(first), '.next', 'BUILD_ID'));
    expect(run(['rollback']).status).not.toBe(0);
    expect(pm2State()).toEqual(before);
    expect(link('current')).toBe('releases/' + second);
    expect(stubLog().match(/^pm2 start/gm)).toHaveLength(2);
  });

  it('does not restart an unhealthy recovery target or persist the failed deployment', () => {
    const first = releaseWithSettings('first');
    const second = releaseWithSettings('second');
    approve('DIRECTORY_SOURCE=snapshot');
    deploy(first);
    approve('DIRECTORY_SOURCE=local');
    const result = run(['deploy', second], { FAIL_CHECK_SHA: first, FAIL_SMOKE_SHA: second });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain('also failed its checks');
    expect(stubLog().match(/^pm2 start/gm)).toHaveLength(2);
    expect(stubLog().match(/^pm2 save/gm)).toHaveLength(1);
    expect(stubLog().trim().split('\n').at(-1)).toBe('check ' + first + ' snapshot');
    // A later retry must target the previous known release, even if its
    // first check failed before the script got as far as moving the link.
    expect(run(['rollback']).status).toBe(0);
    expect(pm2State().sha).toBe(first);
    expect(link('previous')).toBe('releases/' + LEGACY);
  });

  it.each(['FAIL_START_SHA', 'FAIL_SMOKE_SHA', 'FAIL_SAVE_SHA'])(
    'can retry the approved read-only switch after %s without reviving writes', (failure) => {
      const first = releaseWithSettings('read-only');
      const second = releaseWithSettings('writable');
      approve('DIRECTORY_SOURCE=snapshot\nSMOKE_MIN_DIRECTORY_COUNT=175\n');
      deploy(first);
      approve('DIRECTORY_SOURCE=local\nSMOKE_MIN_DIRECTORY_COUNT=200\n');
      deploy(second);
      const builds = stubLog().match(/^npm run build/gm);
      const interrupted = run(['rollback'], { [failure]: first });
      expect(interrupted.status).not.toBe(0);
      expect(link('current')).toBe('releases/' + first);
      expect(fs.existsSync(stateFile)).toBe(failure !== 'FAIL_START_SHA');
      expect(interrupted.stderr).toContain('retry');
      const attempts = stubLog().match(/^pm2 start/gm);
      expect(run(['rollback', second]).status).not.toBe(0);
      expect(run(['rollback', first], { FAIL_CHECK_SHA: first }).status).not.toBe(0);
      expect(stubLog().match(/^pm2 start/gm)).toEqual(attempts);
      const retried = run(['rollback', first]);
      expect(retried.status, retried.stderr).toBe(0);
      expect(pm2State()).toEqual({ dir: fs.realpathSync(release(first)), sha: first });
      expect(link('previous')).toBe('releases/' + second);
      expect(smokes().at(-1)).toContain('source=snapshot mode=snapshot floor=175');
      expect(stubLog().match(/^npm run build/gm)).toEqual(builds);
      expect(stubLog().match(/running source=local/g)).toHaveLength(1);
      expect(run(['rollback', first]).status).not.toBe(0);
      expect(stubLog().match(/^pm2 start/gm)).toHaveLength(4);
    }
  );

  it('recovers an interrupted automatic fallback without making the failed deployment previous', () => {
    const first = releaseWithSettings('read-only');
    const second = releaseWithSettings('writable');
    approve('DIRECTORY_SOURCE=snapshot');
    deploy(first);
    const previous = link('previous');
    approve('DIRECTORY_SOURCE=local');
    expect(run(['deploy', second], { FAIL_SMOKE_SHA: second, FAIL_START_SHA: first }).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + first);
    expect(fs.existsSync(stateFile)).toBe(false);
    const retried = run(['rollback']);
    expect(retried.status, retried.stderr).toBe(0);
    expect(pm2State().sha).toBe(first);
    expect(link('previous')).toBe(previous);
    expect(smokes().at(-1)).toContain('source=snapshot');
    expect(stubLog().match(/^pm2 save/gm)).toHaveLength(2);
  });

  it('will not start an incomplete recovery if its saved settings have disappeared', () => {
    const first = releaseWithSettings('first');
    const second = releaseWithSettings('second');
    approve('DIRECTORY_SOURCE=snapshot');
    deploy(first);
    deploy(second);
    expect(run(['rollback'], { FAIL_START_SHA: first }).status).not.toBe(0);
    fs.unlinkSync(path.join(runtimeRoot, 'directory-releases', first + '.json'));
    expect(run(['rollback']).status).not.toBe(0);
    expect(stubLog().match(/^pm2 start/gm)).toHaveLength(3);
    expect(fs.existsSync(stateFile)).toBe(false);
  });

  // This single recovery history spans eleven shell invocations with real
  // temporary Git repositories. Keep the longer budget local to this scenario.
  it('preserves a pending recovery until a distinct checked read-only replacement is ready', { timeout: 30_000 }, () => {
    const first = releaseWithSettings('first');
    const second = releaseWithSettings('second');
    const replacement = releaseWithSettings('fresh snapshot');
    approve('DIRECTORY_SOURCE=snapshot');
    deploy(first);
    approve('DIRECTORY_SOURCE=local');
    deploy(second);
    expect(run(['rollback'], { FAIL_START_SHA: first }).status).not.toBe(0);
    const marker = path.join(prodRoot, 'shared', '.pending-rollback');
    const pending = fs.readFileSync(marker, 'utf8');
    for (const target of [first, second, replacement]) {
      expect(run(['deploy', target]).status).not.toBe(0);
    }
    expect(stubLog()).not.toContain('npm run build sha=' + replacement);
    expect(fs.existsSync(path.join(runtimeRoot, 'directory-releases', replacement + '.json'))).toBe(false);
    approve('DIRECTORY_SOURCE=snapshot');
    expect(run(['deploy', replacement], { FAIL_CHECK_SHA: replacement }).status).not.toBe(0);
    expect(fs.readFileSync(marker, 'utf8')).toBe(pending);
    expect(fs.existsSync(stateFile)).toBe(false);
    expect(run(['deploy', replacement], { FAIL_SMOKE_SHA: replacement }).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + replacement);
    expect(run(['rollback']).status).toBe(0);
    expect(pm2State().sha).toBe(replacement);
    expect(fs.existsSync(marker)).toBe(false);
    expect(stubLog().match(/running source=local/g)).toHaveLength(1);
    deploy(releaseWithSettings('next'));
    deploy(releaseWithSettings('latest'));
    expect(fs.existsSync(release(replacement))).toBe(true);
  });

  it('records automatic fallback before deleting any process and refuses to switch without that record', () => {
    const [first, second] = shas;
    deploy(first);
    const failed = run(['deploy', second], { FAIL_RECOVERY_RECORD: 'yes' });
    expect(failed.status).not.toBe(0);
    expect(link('current')).toBe('releases/' + first);
    expect(link('previous')).toBe('releases/' + LEGACY);
    expect(pm2State().sha).toBe(first);
    expect(stubLog().match(/^pm2 delete/gm)).toHaveLength(1);
    deploy(second);
    expect(stubLog()).toContain('before delete automatic ' + second + ' ' + first);
    expect(fs.existsSync(path.join(prodRoot, 'shared', '.pending-rollback'))).toBe(false);
    expect(run(['rollback'], { FAIL_RECOVERY_RECORD: 'yes' }).status).not.toBe(0);
    expect(pm2State().sha).toBe(second);
    expect(link('current')).toBe('releases/' + second);
  });

  it('stops before making changes if recovery information is inconsistent', () => {
    deploy(shas[0]);
    const marker = path.join(prodRoot, 'shared', '.pending-rollback');
    const before = pm2State();
    for (const value of ['invalid', 'manual ' + shas[0] + ' ' + shas[0], 'automatic ' + shas[2] + ' ' + shas[1]]) {
      writeFile(marker, value + '\n');
      expect(run(['rollback']).status).not.toBe(0);
      expect(run(['deploy', shas[1]]).status).not.toBe(0);
      expect(pm2State()).toEqual(before);
    }
    expect(stubLog().match(/^pm2 start/gm)).toHaveLength(1);
  });

  it('does not switch to a release with a missing rollback record', () => {
    const first = releaseWithSettings('first');
    const second = releaseWithSettings('second');
    deploy(first);
    deploy(second);
    fs.unlinkSync(path.join(runtimeRoot, 'directory-releases', first + '.json'));
    expect(run(['rollback']).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + second);
    expect(smokes()).toHaveLength(2);
    fs.unlinkSync(path.join(runtimeRoot, 'directory-releases', second + '.json'));
    expect(run(['deploy', releaseWithSettings('third')]).status).not.toBe(0);
    expect(link('current')).toBe('releases/' + second);
    expect(smokes()).toHaveLength(2);
  });
});

describe('deploy-prod.sh rollback', () => {
  it('leaves both releases and the running process untouched if another build holds the lock', () => {
    deploy(shas[0]);
    deploy(shas[1]);
    const before = stubLog();
    const current = pm2State();
    const result = run(['rollback'], { FLOCK_STATUS: '1' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Another VPS build held the lock');
    expect(stubLog()).toEqual(before);
    expect(pm2State()).toEqual(current);
    expect(link('current')).toBe(`releases/${shas[1]}`);
    expect(link('previous')).toBe(`releases/${shas[0]}`);
  });

  it('swaps current and previous without rebuilding', () => {
    deploy(shas[0]);
    deploy(shas[1]);
    const buildsBefore = stubLog().match(/^npm run build/gm)?.length;

    const first = run(['rollback']);
    expect(first.status, first.stderr).toBe(0);
    expect(link('current')).toBe(`releases/${shas[0]}`);
    expect(link('previous')).toBe(`releases/${shas[1]}`);
    expect(pm2State()).toEqual({ dir: fs.realpathSync(release(shas[0])), sha: shas[0] });

    const second = run(['rollback']);
    expect(second.status, second.stderr).toBe(0);
    expect(link('current')).toBe(`releases/${shas[1]}`);
    expect(link('previous')).toBe(`releases/${shas[0]}`);
    expect(stubLog().match(/^npm run build/gm)?.length).toBe(buildsBefore);
  });

  it('can return to the legacy app after the first deploy', () => {
    deploy(shas[0]);
    const smokesBefore = stubLog().match(/^npm run smoke:dev/gm)?.length;

    const result = run(['rollback']);

    expect(result.status, result.stderr).toBe(0);
    expect(link('current')).toBe(`releases/${LEGACY}`);
    expect(pm2State()).toEqual({ dir: fs.realpathSync(path.join(prodRoot, 'app')), sha: '' });
    expect(stubLog().match(/^npm run smoke:dev/gm)?.length).toBe(smokesBefore);
  });

  it('refuses a release that is not on the server', () => {
    deploy(shas[0]);

    const result = run(['rollback', shas[3]]);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('is not on the server');
    expect(link('current')).toBe(`releases/${shas[0]}`);
  });
});

describe('Deploy Prod workflow', () => {
  const workflow = fs.readFileSync(workflowPath, 'utf8');

  it('runs only by hand, from main, behind the production environment', () => {
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).not.toMatch(/^\s+(push|pull_request|workflow_run|schedule):/m);
    expect(workflow).toContain("if: github.ref == 'refs/heads/main'");
    expect(workflow).toContain('name: production');
    expect(workflow).toContain('url: https://chinesearizona.com');
    expect(workflow).toContain('group: deploy-prod');
    expect(workflow).toContain('cancel-in-progress: false');
    expect(workflow).toContain('select(.type == "required_reviewers")');
  });

  it('only deploys main SHAs that passed Dev CI and already shipped to dev', () => {
    expect(workflow).toContain('git merge-base --is-ancestor "$DEPLOY_SHA" origin/main');
    expect(workflow).toContain('/actions/workflows/ci.yml/runs');
    expect(workflow).toContain('/actions/workflows/deploy-dev.yml/runs');
    expect(workflow).toContain('select(.name == "Deploy exact SHA to VPS")');
    expect(workflow).toContain('npm run verify');
  });

  it('finds dev deploy runs by SHA and filters on their conclusion itself (#519)', () => {
    const start = workflow.indexOf('dev_run_ids="$(');
    const devQuery = workflow.slice(start, workflow.indexOf(')"', start));

    expect(start).toBeGreaterThan(-1);
    expect(devQuery).toContain('/actions/workflows/deploy-dev.yml/runs');
    expect(devQuery).toContain('-f head_sha="$DEPLOY_SHA"');
    expect(devQuery).toContain('--paginate');
    expect(devQuery).toContain('select(.conclusion == "success")');
    // GitHub's status=success filter returned no runs for a dev deploy that had just finished.
    expect(devQuery).not.toContain('status=success');
  });

  it('uses its own secrets and never trusts unknown host keys', () => {
    for (const secret of [
      'PROD_VPS_HOST',
      'PROD_VPS_PORT',
      'PROD_VPS_USER',
      'PROD_VPS_SSH_KEY',
      'PROD_VPS_SSH_KNOWN_HOSTS',
    ]) {
      expect(workflow).toContain(`secrets.${secret}`);
    }
    expect(workflow).not.toContain('secrets.DEV_');
    expect(workflow).toContain('-o StrictHostKeyChecking=yes');
    expect(workflow).not.toContain('accept-new');
    expect(workflow).not.toContain('StrictHostKeyChecking=no');
    expect(workflow).toContain('< ops/deploy-prod/deploy-prod.sh');
  });
});

describe('VPS build lock', () => {
  it('is shared by Deploy Dev and Deploy Prod', () => {
    const devWorkflow = fs.readFileSync(devWorkflowPath, 'utf8');
    const script = fs.readFileSync(scriptPath, 'utf8');

    expect(devWorkflow).toContain('exec 9>>"${VPS_BUILD_LOCK_FILE:-$HOME/.chinesearizona-vps-build.lock}"');
    expect(script).toContain('exec 9>>"$LOCK_FILE"');
    expect(devWorkflow).toContain('flock -w 1800 9');
    expect(devWorkflow.indexOf('flock -w 1800 9')).toBeLessThan(devWorkflow.indexOf('npm run build'));
    expect(script).toContain('LOCK_FILE="${VPS_BUILD_LOCK_FILE:-$HOME/.chinesearizona-vps-build.lock}"');
  });

  it('is never inherited by a pm2 daemon', () => {
    const devWorkflow = fs.readFileSync(devWorkflowPath, 'utf8');
    const script = fs.readFileSync(scriptPath, 'utf8');
    const pm2Lines = [...devWorkflow.split('\n'), ...script.split('\n')]
      .map((line) => line.trim())
      .filter((line) => /^(if )?pm2 /.test(line));

    expect(pm2Lines.length).toBeGreaterThanOrEqual(8);
    for (const line of pm2Lines) {
      expect(line).toContain('9>&-');
    }
  });
});

describe('production pm2 config', () => {
  it('serves the current release on port 3001 with production runtime data', () => {
    const require = createRequire(import.meta.url);
    const config = require(ecosystemPath) as {
      apps: Array<{ args: string; cwd: string; env: Record<string, string>; name: string }>;
    };
    const [app] = config.apps;
    const runtimeRoot = '/var/www/runtime-data/chinesearizona.com/web';

    expect(app.name).toBe('main-chinesearizona');
    expect(app.cwd).toBe('/var/www/chinesearizona.com/current');
    expect(app.args).toContain('--port 3001');
    expect(app.env.PORT).toBe('3001');
    expect(app.env).not.toHaveProperty('RADAR_STORAGE_MODE');
    expect(app.env.CHINESEARIZONA_RUNTIME_DATA_ROOT).toBe(runtimeRoot);

    const script = fs.readFileSync(scriptPath, 'utf8');
    for (const name of [
      'RADAR_STORE_PATH_AUSTIN',
      'RADAR_STORE_PATH_LOS_ANGELES',
      'SF_BAY_RADAR_STORE_PATH',
      'ARTICLE_EN_TRANSLATION_CACHE_PATH',
      'ARTICLE_ZH_TRANSLATION_CACHE_PATH',
      'GENERATED_LOCAL_ARTICLES_PATH',
    ]) {
      expect(app.env[name]).toMatch(new RegExp(`^${runtimeRoot}/`));
      // The build and the running app must use the same paths.
      expect(script).toContain(`export ${name}="$RUNTIME_DATA_ROOT${app.env[name].slice(runtimeRoot.length)}"`);
    }
  });

  it('keeps release folders out of the /var/www clean-tree check', () => {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');

    for (const entry of [
      'chinesearizona.com/releases/',
      'chinesearizona.com/shared/',
      'chinesearizona.com/current',
      'chinesearizona.com/previous',
    ]) {
      expect(gitignore).toContain(entry);
    }
  });

  it('is documented in the README runbook', () => {
    const readme = fs.readFileSync(readmePath, 'utf8');

    expect(readme).toContain('## Production deploys (chinesearizona.com)');
    expect(readme).toContain('`production`');
    expect(readme).toContain('action=rollback');
  });
});
