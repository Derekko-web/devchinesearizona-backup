import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { independentAccessSample } from '../../../ops/closed-loop/access-log-health.mjs';
import { syncFindingIssue } from '../../../ops/closed-loop/issue-sync.mjs';

const keys = [
  'cron-arizona-radar', 'cron-sunbird', 'nginx-5xx', 'pm2-missing', 'pm2-restarts', 'pm2-unreadable',
  'runtime-errors', 'smoke', 'stale-radar-store', 'stale-sunbird-sync', 'prod-pm2-missing',
  'prod-pm2-restarts', 'prod-runtime-errors', 'prod-smoke', 'prod-nginx-5xx',
];
const privateText = 'fixture-sensitive https://private.invalid/?token=fixture@example.invalid 192.0.2.1';
const forbidden = /fixture|invalid|https?:|192\.0\.2\.1|Traceback|GET |Bearer |HTTP\/|example\.com/i;

describe('issue publication allowlist', () => {
  it.each(keys)('rebuilds both create and update payloads for %s', async (key) => {
    for (const existing of [false, true]) {
      const body = '<!-- closed-loop:dev:' + key + ' -->\n' + privateText;
      const writes = [];
      await syncFindingIssue({
        key, repository: 'example/monitor', source: privateText,
        finding: {
          key, body: privateText, labels: [privateText], title: privateText, source: privateText,
          count: privateText, held: privateText, modeMismatch: privateText, unavailable: privateText,
        },
        request: async (_, options) => {
          if (!options) return { items: existing ? [{ body, number: 42 }] : [] };
          writes.push(options);
        },
      });
      expect(writes).toHaveLength(1);
      expect(writes[0].method).toBe(existing ? 'PATCH' : 'POST');
      expect(writes[0].body).not.toMatch(forbidden);
      expect(JSON.parse(writes[0].body).body).toContain('<!-- closed-loop:dev:' + key + ' -->');
    }
  });

  it('rejects unknown keys, conflicting keys and unsafe destinations before any requests', async () => {
    const requests = [];
    const valid = { repository: 'example/monitor', key: 'smoke', request: async (url) => requests.push(url) };
    for (const bad of [{ key: privateText }, { key: '__proto__' }, { finding: { key: 'prod-smoke' } },
      { repository: '../repository?foo=secret' }]) {
      await expect(syncFindingIssue({ ...valid, ...bad })).rejects.toThrow();
    }
    expect(requests).toEqual([]);
  });
});

function line(path, status = 503, method = 'GET', date = new Date()) {
  const [day, month, year, time] = date.toUTCString().split(' ').slice(1);
  return '192.0.2.1 - - [' + [day, month, year].join('/') + ':' + time + ' +0000] "' +
    method + ' ' + path + ' HTTP/2.0" ' + status + ' 18 "-" "' + privateText + '"';
}

const held = ['/advertise', '/zh/advertise', '/add-business', '/zh/add-business']
  .flatMap((path) => [line(path), line(path, 503, 'HEAD')]);
const genuine = [
  line('/advertise?test=1'), line('/advertise/'), line('/zh-tw/advertise'), line('/zh/add-business/more'),
  line('/advertise', 503, 'POST'), line('/advertise', 500), line('/zh/add-business', 502),
  line('/business'), line('/advertise', 503, 'PUT'), line('/zh/advertise', 504, 'HEAD'),
];

function withDirectory(test) {
  const root = mkdtempSync(join(tmpdir(), 'signal-fixture-'));
  try {
    return test(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

it('recognizes only the known owner link parameters and retains POST and non-503 errors', () => {
  withDirectory((root) => {
    const log = join(root, 'access');
    const options = { sampleSize: 5000, windowMinutes: 60, healthy: true };
    const old = '/add-business?businessSlug=example-mesa&businessName=Test%20Market';
    const oldZh = '/zh/add-business?businessName=%E5%BA%97&businessSlug=example-mesa';
    const samples = [
      line(old), line(oldZh, 503, 'HEAD'), line('/add-business?businessName=Example'),
      line(old, 503, 'POST'), line(oldZh, 500), line(old + '&extra=1'),
      line('/advertise?businessName=Example'), line('/add-business?businessName=x&businessName=y'),
      line('/add-business?businessSlug=example'), line('/add-business?businessName='),
      line('/business?businessName=Example'), line('/zh/add-business?extra=test'),
    ];
    writeFileSync(log, samples.join('\n'));
    expect(independentAccessSample(log, options)).toEqual({ count: 9, held: 3, unavailable: false });
    expect(independentAccessSample(log, { ...options, healthy: false }))
      .toEqual({ count: samples.length, held: 0, unavailable: false });
  });
});

it('only counts exact English aliases as holds on a healthy intake-only site', () => {
  withDirectory((root) => {
    const log = join(root, 'access');
    const options = { sampleSize: 5000, windowMinutes: 60, healthy: true, intakeOnly: true };
    const aliases = [
      line('/en/advertise'), line('/en/advertise', 503, 'HEAD'),
      line('/en/add-business'), line('/en/add-business', 503, 'HEAD'),
      line('/en/add-business?businessName=Example&businessSlug=example-mesa'),
    ];
    const errors = [
      line('/en/advertise?unknown=1'), line('/en/advertise/'), line('/en/advertise', 503, 'POST'),
      line('/en/add-business?businessName=Example&extra=1'), line('/en/advertise', 502),
      line('/en/add-business', 500), line('/en/business'), line('/en/en/advertise'),
      line('/zh-tw/advertise'), line('/fr/add-business'),
    ];
    writeFileSync(log, [...aliases, ...errors].join('\n'));
    expect(independentAccessSample(log, options)).toEqual({ count: 10, held: 5, unavailable: false });
    // On the development snapshot these aliases redirect. A 503 is unexpected.
    for (const condition of [{ healthy: false }, { intakeOnly: false }]) {
      expect(independentAccessSample(log, { ...options, ...condition }))
        .toEqual({ count: 15, held: 0, unavailable: false });
    }
  });
});

it('bounds the tail and separates exact GET and HEAD holds only on healthy releases', () => {
  withDirectory((root) => {
    const log = join(root, 'access');
    const options = { sampleSize: 5000, windowMinutes: 60, healthy: true };
    expect(independentAccessSample(log, options)).toEqual({ unavailable: true });
    expect(independentAccessSample(root, options)).toEqual({ unavailable: true });
    writeFileSync(log, [line('/before-cutoff'), 'x'.repeat(5 * 1024 * 1024), ...held, ...genuine,
      line('/expired', 500, 'GET', new Date(Date.now() - 7200_000)), line('/ignored', 200)].join('\n'));
    expect(independentAccessSample(log, options)).toEqual({ count: 10, held: 8, unavailable: false });
    expect(independentAccessSample(log, { ...options, healthy: false }))
      .toEqual({ count: 18, held: 0, unavailable: false });
    expect(independentAccessSample(log, { ...options, sampleSize: 2 }))
      .toEqual({ count: 0, held: 0, unavailable: false });
  });
});

// Real entry point with entirely in-memory HTTP and subprocess sentinels. No
// host environment, GitHub credentials, service manager, or real logs involved.
const child = String.raw`
  import cp from 'node:child_process';
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  const trace = { commands: [], privateFiles: [], keys: [], writes: [], routes: [] };
  const fixture = process.env.TEST_SCENARIO;
  cp.execFileSync = (cmd) => {
    trace.commands.push(cmd);
    return 'Traceback fixture-sensitive Bearer example';
  };
  for (const method of ['existsSync', 'statSync', 'readFileSync', 'writeFileSync', 'openSync']) {
    const original = fs[method];
    fs[method] = (path, ...args) => {
      if (String(path).includes('sentinel') || String(path).includes('/logs/closed-loop')) trace.privateFiles.push(method);
      return original(path, ...args);
    };
  }
  syncBuiltinESMExports();
  const snapshot = { ok: true, mode: 'snapshot', readOnly: true, snapshot: { rows: 229 },
    checks: { app: { ok: true }, publicSnapshot: { ok: true } } };
  const local = { ok: true, mode: 'local', readOnly: false, publicIntakeOnly: true,
    checks: { app: { ok: true }, postgres: { ok: true }, writes: { ok: true } } };
  globalThis.fetch = async (url, init) => {
    const { hostname, pathname, searchParams } = new URL(url);
    if (hostname === 'api.github.com') {
      const key = searchParams.get('q')?.split('closed-loop:dev:')[1];
      if (key) trace.keys.push(key);
      if (init.body) trace.writes.push(JSON.parse(init.body));
      if (fixture === 'api-error') return new Response('Traceback fixture-sensitive', { status: 403 });
      return Response.json({ items: [] });
    }
    trace.routes.push(hostname + pathname);
    const production = hostname === 'prod.invalid';
    if (production && fixture === 'route-error' && pathname === '/zh/business') throw Error('fixture-sensitive');
    if (pathname !== '/api/health') return new Response('');
    if (production && fixture === 'bad-type') return new Response('fixture-sensitive');
    if (production && fixture === 'mismatch') return Response.json(snapshot);
    if (production && fixture === 'bad-ok') local.ok = 'false';
    if (production && fixture === 'bad-app') local.checks.app.ok = false;
    if (production && fixture === 'bad-writes') local.checks.writes.ok = false;
    if (production && fixture === 'bad-postgres') local.checks.postgres.ok = false;
    if (production && fixture === 'full-mode') local.publicIntakeOnly = false;
    if (!production && fixture === 'empty-snapshot') snapshot.snapshot.rows = 0;
    return Response.json({ ...(production ? local : snapshot), gitSha: 'fixture-sensitive', buildTime: 'fixture-sensitive' });
  };
  await import('../../ops/closed-loop/collect-dev-signals.mjs');
  console.log(JSON.stringify(trace));
`;

function collect(scenario, extra = {}) {
  return withDirectory((root) => {
    const sample = scenario === 'english-holds' ? Array(6).fill(line('/en/advertise')) : held;
    writeFileSync(join(root, 'dev'), sample.join('\n'));
    if (scenario !== 'missing') writeFileSync(join(root, 'prod'), scenario === 'malformed' ? 'fixture-sensitive' :
      [...sample, ...(scenario === 'genuine' ? genuine : [])].join('\n'));
    const base = join(root, 'sentinel');
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', child], {
      encoding: 'utf8',
      env: {
        TEST_SCENARIO: scenario, CLOSED_LOOP_GITHUB_TOKEN: 'fixture-sensitive',
        CLOSED_LOOP_ENV: join(root, 'none'), CLOSED_LOOP_APP_ROOT: root, CLOSED_LOOP_REPO_ROOT: root,
        CLOSED_LOOP_ARIZONA_RUNTIME: 'independent', CLOSED_LOOP_ROUTE_ATTEMPTS: '1',
        CLOSED_LOOP_BASE_URL: 'https://dev.invalid', CLOSED_LOOP_PROD_BASE_URL: 'https://prod.invalid',
        CLOSED_LOOP_ACCESS_LOG: join(root, 'dev'), CLOSED_LOOP_PROD_ACCESS_LOG: join(root, 'prod'),
        CLOSED_LOOP_PM2_ERROR_LOG: base, CLOSED_LOOP_PROD_PM2_ERROR_LOG: base,
        CLOSED_LOOP_RADAR_LOG: base, CLOSED_LOOP_ARTICLE_LOG: base, CLOSED_LOOP_RADAR_STORE_PATH: base,
        ...extra,
      },
    });
    const lines = result.stdout.trim().split('\n');
    const trace = JSON.parse(lines.pop());
    const summary = JSON.parse(lines.join('\n') || '{}');
    expect(JSON.stringify([trace.writes, summary, result.stderr])).not.toMatch(forbidden);
    return { ...trace, summary, status: result.status };
  });
}

describe('standalone Arizona collector', () => {
  it('checks both public directories and synchronizes only four active signal keys', () => {
    const result = collect('ok');
    expect(result.status).toBe(0);
    expect(result.keys).toEqual(['smoke', 'nginx-5xx', 'prod-smoke', 'prod-nginx-5xx']);
    expect(result.commands).toEqual([]);
    expect(result.privateFiles).toEqual([]);
    expect(result.writes).toEqual([]);
    for (const host of ['prod.invalid', 'dev.invalid']) {
      for (const path of ['/business', '/zh/business', '/api/health']) expect(result.routes).toContain(host + path);
    }
    expect(result.summary.samples['prod-nginx-5xx']).toEqual({ count: 0, held: 8, unavailable: false });
  });

  it('distinguishes English maintenance pages from expected redirects in the preview', () => {
    const result = collect('english-holds');
    expect(result.summary.findings.map((item) => item.key)).toEqual(['nginx-5xx']);
    expect(result.summary.samples['prod-nginx-5xx']).toEqual({ count: 0, held: 6, unavailable: false });
    expect(result.summary.samples['nginx-5xx']).toEqual({ count: 6, held: 0, unavailable: false });
  });

  it.each(['bad-type', 'bad-ok', 'bad-app', 'bad-writes', 'bad-postgres', 'full-mode', 'mismatch', 'route-error'])(
    'counts maintenance responses on a broken production site under %s', (failure) => {
      const result = collect(failure);
      expect(result.summary.findings.map((item) => item.key)).toEqual(['prod-smoke', 'prod-nginx-5xx']);
      expect(result.summary.samples['prod-nginx-5xx']).toMatchObject({ count: 8, held: 0 });
      expect(result.summary.samples['nginx-5xx']).toMatchObject({ count: 0, held: 8 });
      if (failure === 'mismatch') expect(JSON.stringify(result.writes)).toContain('Unexpected directory operating mode');
    }
  );

  it('does not suppress dev failures on an invalid snapshot or hide genuine errors elsewhere', () => {
    expect(collect('empty-snapshot').summary.findings.map((item) => item.key)).toEqual(['smoke', 'nginx-5xx']);
    const result = collect('genuine');
    expect(result.summary.findings.map((item) => item.key)).toEqual(['prod-nginx-5xx']);
    expect(JSON.stringify(result.writes)).toContain('Unexpected server errors: 10');
  });

  it.each(['missing', 'malformed'])('reports an unreadable %s sample instead of closing an alert', (scenario) => {
    const result = collect(scenario);
    expect(result.summary.findings.map((item) => item.key)).toEqual(['prod-nginx-5xx']);
    expect(JSON.stringify(result.writes)).toContain('access log sample unavailable');
  });

  it('keeps legacy PM2 checks without leaking even an unparseable process list', () => {
    const result = collect('ok', { CLOSED_LOOP_ARIZONA_RUNTIME: undefined });
    expect(result.commands).toEqual(['pm2', 'tail', 'pm2', 'tail']);
    expect(result.summary.findings.map((item) => item.key)).toContain('pm2-unreadable');
    expect(result.keys.sort()).toEqual([...keys].sort());
  });

  it('supports a local summary even when an inherited token is present', () => {
    const result = collect('genuine', { CLOSED_LOOP_DRY_RUN: '1' });
    expect(result.summary.ok).toBe(false);
    expect(result.keys).toEqual([]);
    expect(result.writes).toEqual([]);
  });

  it('fails closed on configuration and API errors without printing private response text', () => {
    for (const config of [
      { CLOSED_LOOP_DRY_RUN: 'fixture-sensitive' }, { CLOSED_LOOP_ARIZONA_RUNTIME: 'fixture-sensitive' }, { CLOSED_LOOP_PROD_SCOPE: 'public' },
      { CLOSED_LOOP_GITHUB_REPOSITORY: 'fixture-sensitive/../../private' },
      { CLOSED_LOOP_BASE_URL: 'https://fixture-sensitive@private.invalid/?key=fixture' },
    ]) {
      const result = collect('invalid', config);
      expect(result.status).toBe(1);
      expect(result.keys).toEqual([]);
      expect(result.writes).toEqual([]);
      expect(result.routes).toEqual([]);
    }
    expect(collect('api-error').status).toBe(1);
  });
});
