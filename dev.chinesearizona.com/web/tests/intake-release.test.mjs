import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Run the actual candidate checker on ephemeral loopback with a synthetic
// handler. No database, account credentials or external requests are needed.
const fixture = `
export default function next() {
  const passing = { ok: true, required: true };
  const disabled = { ok: false, required: false };
  const requests = [];
  return {
    async prepare() {},
    getRequestHandler() {
      return async (req, res) => {
        if (req.method !== 'GET' || req.headers['x-release-probe'] ||
            req.headers['x-directory-test'] !== 'synthetic' || req.headers.dnt !== '1') {
          throw new Error('Invalid release request');
        }
        requests.push(req.url);
        if (req.url === '/api/health') {
          const intake = process.env.FIXTURE !== 'ordinary';
          res.setHeader('content-type', 'application/json');
          return res.end(JSON.stringify({
            mode: 'local', readOnly: false, publicIntakeOnly: intake,
            ok: true, gitSha: 'release', buildTime: '2026-06-03T23:32:58Z',
            checks: { postgres: passing, writes: passing, accountService: intake ? disabled : passing }
          }));
        }
        res.setHeader('content-type', 'text/html');
        const tag = '<main data-dpl-id="release">ChineseArizona ';
        if (req.url.endsWith('/business')) {
          return res.end(tag + (req.url.startsWith('/zh') ? '顯示 1-24，共 229 筆' : 'Showing 1-24 of 229'));
        }
        if (req.url.endsWith('/contact')) {
          return res.end(tag + '<form id="contact-message-form"></form>');
        }
        if (req.url === '/api/report' && process.env.FIXTURE === 'open') {
          return res.end('do not print response bodies');
        }
        res.statusCode = 503;
        res.setHeader('retry-after', '120');
        if (req.url.startsWith('/api/')) {
          res.setHeader('content-type', 'application/json');
          return res.end(JSON.stringify({ ok: false }));
        }
        if (req.url === '/advertise' && process.env.FIXTURE !== 'stale-advertise') {
          return res.end('<h1>Advertising is paused</h1><a href="/contact#contact-message">Ask a question</a>');
        }
        return res.end('Accounts and listing changes are paused');
      };
    },
    async close() {
      if (process.env.FIXTURE === 'intake' &&
          (new Set(requests).size !== 14 || !requests.includes('/zh/contact') ||
           !requests.includes('/api/report'))) throw new Error('Missing release probe');
      if (process.env.FIXTURE === 'ordinary' && requests.length !== 3) throw new Error('Unexpected probe');
    },
  };
}
`;

function checkCandidate(env) {
  const cwd = mkdtempSync(join(tmpdir(), 'arizona-check-intake-'));
  try {
    for (const dir of ['scripts/directory', 'node_modules/next', '.next']) {
      mkdirSync(join(cwd, dir), { recursive: true });
    }
    const entry = 'scripts/directory/check-release.mjs';
    for (const file of [entry, 'scripts/smoke-dev.mjs']) {
      copyFileSync(new URL('../' + file, import.meta.url), join(cwd, file));
    }
    writeFileSync(join(cwd, 'node_modules/next/package.json'), JSON.stringify({ type: 'module', main: 'index.js' }));
    writeFileSync(join(cwd, 'node_modules/next/index.js'), fixture);
    writeFileSync(join(cwd, '.next/routes-manifest.json'), JSON.stringify({ deploymentId: 'release' }));
    return spawnSync(process.execPath, [entry], {
      cwd,
      env: { DIRECTORY_SOURCE: 'local', GIT_SHA: 'release', SMOKE_MIN_DIRECTORY_COUNT: '229', ...env },
      timeout: 10_000,
      encoding: 'utf8',
    });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

describe('private local release probe', () => {
  it.each([
    ['ordinary', {}],
    ['intake', { DIRECTORY_PUBLIC_INTAKE_ONLY: '1' }],
  ])('verifies the exact %s candidate contract', (FIXTURE, env) => {
    const run = checkCandidate({ FIXTURE, ...env });
    expect(run.status).toBe(0);
    expect(run.stdout).toBe('');
  });

  it.each([
    { FIXTURE: 'open', DIRECTORY_PUBLIC_INTAKE_ONLY: '1' },
    { FIXTURE: 'stale-advertise', DIRECTORY_PUBLIC_INTAKE_ONLY: '1' },
    { FIXTURE: 'ordinary', DIRECTORY_PUBLIC_INTAKE_ONLY: '1' },
    { FIXTURE: 'intake', SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY: '1' },
    { FIXTURE: 'intake', DIRECTORY_PUBLIC_INTAKE_ONLY: '1', DIRECTORY_SOURCE: 'snapshot' },
  ])('refuses an open or mismatched deployment without reporting private bodies', (env) => {
    const run = checkCandidate(env);
    expect(run.status).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr.trim()).toBe('Directory readiness check failed before activation.');
  });
});
