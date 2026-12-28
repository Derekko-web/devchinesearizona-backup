import { describe, expect, it } from 'vitest';

import {
  buildSmokeChecks,
  extractDeployIds,
  extractDirectoryCounts,
  pinnedCityChecks,
  runSmokeCheck,
  runSmokeChecks,
} from '../scripts/smoke-dev.mjs';

function textResponse(body, init = {}) {
  return new Response(body, {
    status: init.status || 200,
    headers: init.headers || {
      'content-type': 'text/html; charset=utf-8',
    },
  });
}

describe('deploy smoke script', () => {
  it('extracts rendered directory counts from server HTML', () => {
    expect(
      extractDirectoryCounts(
        '<main>Showing 1-24 of 322</main><script>Showing 1-24 of 335</script>'
      )
    ).toEqual([322, 335]);
  });

  it('extracts Next deploy identifiers from HTML and asset URLs', () => {
    expect(
      extractDeployIds(
        '<html data-dpl-id="a2ae78757e262ba881109d053525946c04ac03fa"><script src="/_next/app.js?dpl=4f3f644"></script>'
      )
    ).toEqual(['a2ae78757e262ba881109d053525946c04ac03fa', '4f3f644']);
  });

  it('builds public city-domain checks by default', () => {
    const checks = buildSmokeChecks({
      DEV_SITE_URL: 'https://dev.example.com/',
      SMOKE_AUSTIN_URL: 'https://austin.example.com/',
      SMOKE_LOS_ANGELES_URL: 'https://la.example.com/',
      SMOKE_SF_BAY_URL: 'https://sf.example.com/',
    });

    expect(checks.map((check) => check.id)).toEqual(
      expect.arrayContaining([
        'dev:health',
        'ChineseAustin:business-directory',
        'ChineseLosAngeles:business-directory',
        'ChineseSFBay:business-directory',
      ])
    );
  });

  it('can limit checks to the primary dev domain for local debugging', () => {
    const checks = buildSmokeChecks({
      DEV_SITE_URL: 'https://dev.example.com/',
      SMOKE_SKIP_PUBLIC_DOMAINS: 'true',
    });

    expect(checks.some((check) => check.id === 'ChineseAustin:business-directory')).toBe(false);
    expect(checks.some((check) => check.id === 'dev:health')).toBe(true);
  });

  it('fails health checks when the deployed SHA is stale', async () => {
    const result = await runSmokeCheck(
      {
        expectedStatuses: [200],
        followRedirects: true,
        id: 'dev:health',
        kind: 'health',
        origin: 'https://dev.example.com',
        path: '/api/health',
      },
      {
        expectedGitSha: 'new-sha',
        fetchImpl: async () =>
          textResponse(
            JSON.stringify({
              buildTime: '2026-06-03T23:32:58Z',
              checks: {
                app: { ok: true, required: true },
              },
              gitSha: 'old-sha',
              ok: true,
              uptimeSeconds: 30,
            }),
            {
              headers: {
                'content-type': 'application/json',
              },
            }
          ),
        timeoutMs: 1000,
        userAgent: 'test',
      }
    );

    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Health gitSha old-sha does not match expected new-sha');
  });

  it('fails city directory checks when the count drops below the required minimum', async () => {
    const result = await runSmokeCheck(
      {
        expectedStatuses: [200],
        followRedirects: true,
        id: 'ChineseAustin:business-directory',
        kind: 'html',
        minDirectoryCount: 200,
        origin: 'https://austin.example.com',
        path: '/business',
        requiredText: ['ChineseAustin', 'Showing 1-24', 'Austin', 'Round Rock'],
      },
      {
        expectedGitSha: 'new-sha',
        fetchImpl: async () =>
          textResponse(
            '<html data-dpl-id="new-sha"><body>ChineseAustin Austin Round Rock Showing 1-24 of 35</body></html>'
          ),
        timeoutMs: 1000,
        userAgent: 'test',
      }
    );

    expect(result.ok).toBe(false);
    expect(result.maxDirectoryCount).toBe(35);
    expect(result.errors).toContain('Directory count 35 is below required minimum 200');
  });

  it('passes directory redirect checks only when the location targets business', async () => {
    const result = await runSmokeCheck(
      {
        expectedLocationPath: '/business',
        expectedStatuses: [301, 302, 307, 308],
        followRedirects: false,
        id: 'ChineseAustin:directory-redirect',
        kind: 'redirect',
        origin: 'https://austin.example.com',
        path: '/directory',
      },
      {
        expectedGitSha: 'new-sha',
        fetchImpl: async () =>
          textResponse('', {
            status: 308,
            headers: {
              location: '/business',
            },
          }),
        timeoutMs: 1000,
        userAgent: 'test',
      }
    );

    expect(result.ok).toBe(true);
    expect(result.locationPath).toBe('/business');
  });
});

describe('separately routed city smoke', () => {
  const env = {
    SMOKE_CITY_ROUTING: 'separate',
    SMOKE_EXPECTED_GIT_SHA: 'a'.repeat(40),
    SMOKE_AUSTIN_GIT_SHA: 'b'.repeat(40),
    SMOKE_LOS_ANGELES_GIT_SHA: 'c'.repeat(40),
    SMOKE_SF_BAY_GIT_SHA: 'd'.repeat(40),
  };
  const pins = {
    'https://chineseaustin.com': env.SMOKE_AUSTIN_GIT_SHA,
    'https://chineselosangeles.com': env.SMOKE_LOS_ANGELES_GIT_SHA,
    'https://chinesesfbay.com': env.SMOKE_SF_BAY_GIT_SHA,
  };
  const checks = pinnedCityChecks(env);
  const options = { expectedGitSha: env.SMOKE_EXPECTED_GIT_SHA, timeoutMs: 1000, userAgent: 'test' };

  it('requires explicit full pins and never treats a missing or disabled peer as a pass', () => {
    for (const overrides of [
      { SMOKE_CITY_ROUTING: 'shared' }, { SMOKE_CITY_ROUTING: 'typo' },
      { SMOKE_EXPECTED_GIT_SHA: '' }, { SMOKE_AUSTIN_GIT_SHA: undefined },
      { SMOKE_LOS_ANGELES_GIT_SHA: 'abc1234' }, { SMOKE_SF_BAY_GIT_SHA: 'z'.repeat(40) },
      { SMOKE_SKIP_PUBLIC_DOMAINS: '1' }, { SMOKE_LOS_ANGELES_URL: 'https://chineseaustin.com' },
    ]) {
      expect(() => buildSmokeChecks({ ...env, ...overrides })).toThrow();
    }
  });

  it('runs every existing city route at the approved origin with its own expected revision', async () => {
    expect(checks).toHaveLength(21);
    const reported = await runSmokeChecks({
      env, checks, fetchImpl: async (url, init) => {
        expect(init.redirect).toBe('manual');
        const request = new URL(url);
        const check = checks.find((entry) => entry.path === request.pathname && entry.origin === request.origin);
        if (check.kind === 'redirect') return textResponse('', { status: 308, headers: { location: '/business' } });
        return textResponse(
          `<html data-dpl-id="${pins[request.origin]}">${check.requiredText.join(' ')} Showing 1-24 of 219</html>`,
          { headers: { 'content-type': check.expectedContentType || 'text/html' } }
        );
      },
    });
    expect(reported.summary).toEqual({ failed: 0, passed: 21, total: 21 });
    const all = buildSmokeChecks(env);
    expect(all.filter((check) => check.pinnedCitySha)).toEqual(checks);
    expect(all.filter((check) => !check.pinnedCitySha)).toEqual(buildSmokeChecks({ SMOKE_SKIP_PUBLIC_DOMAINS: '1' }));
    for (const [origin, pin] of Object.entries(pins)) {
      const peer = reported.results.filter((result) => result.url.startsWith(origin + '/'));
      expect(peer).toHaveLength(7);
      expect(peer.every((result) => result.expectedGitSha === pin)).toBe(true);
      expect(peer.filter((result) => result.deployIds)).toHaveLength(4);
    }
  });

  it('rejects stale, mixed, skipped or cross-city content for each of the three sites', async () => {
    for (const [origin, pin] of Object.entries(pins)) {
      const route = (path) => checks.find((check) => check.origin === origin && check.path === path);
      const home = route('/');
      const evaluate = async (check, response) => {
        const result = await runSmokeCheck(check, { ...options, fetchImpl: async () => response });
        expect(result.ok).toBe(false);
      };
      const brand = home.requiredText[0];
      await evaluate(home, textResponse(brand));
      await evaluate(home, textResponse(`<html data-dpl-id="${env.SMOKE_EXPECTED_GIT_SHA}">${brand}</html>`));
      await evaluate(home, textResponse(`<html data-dpl-id="${pin}">${brand} ?dpl=${env.SMOKE_EXPECTED_GIT_SHA}</html>`));
      await evaluate(home, textResponse(`${brand} ?dpl=${pin}9`));
      await evaluate(home, textResponse(`<html data-dpl-id="${pin}">ChineseArizona</html>`));
      await evaluate(home, textResponse('', { status: 302, headers: { location: 'https://chinesearizona.com' } }));
      await evaluate(route('/directory'), textResponse('', {
        status: 308, headers: { location: 'https://chinesearizona.com/business' },
      }));
    }
  });
});

describe('Arizona release mode checks', () => {
  const passing = { ok: true, required: true };
  const paused = { ok: false, required: false };
  const common = { ok: true, gitSha: 'release', buildTime: '2026-06-03T23:32:58Z' };
  const local = {
    ...common,
    mode: 'local',
    readOnly: false,
    checks: { postgres: passing, writes: passing, accountService: passing },
  };
  const snapshot = {
    ...common,
    mode: 'snapshot',
    readOnly: true,
    snapshot: { generatedAt: new Date().toISOString(), rows: 1 },
    checks: { publicSnapshot: passing, writes: paused },
  };
  const options = { expectedGitSha: 'release', timeoutMs: 1000, userAgent: 'test' };

  function checkById(env, id) {
    return buildSmokeChecks(env).find((check) => check.id === 'dev:' + id);
  }

  function health(body, env = { DIRECTORY_SOURCE: 'local' }) {
    return runSmokeCheck(checkById(env, 'health'), {
      ...options, fetchImpl: async () => Response.json(body),
    });
  }

  const intakeEnv = { DIRECTORY_SOURCE: 'local', DIRECTORY_PUBLIC_INTAKE_ONLY: '1', SMOKE_SKIP_PUBLIC_DOMAINS: '1' };
  const intake = {
    ...local,
    publicIntakeOnly: true,
    checks: { postgres: passing, writes: passing, accountService: paused },
  };

  it('requires independent, explicit opt-in for the local intake health contract', async () => {
    expect(await health(intake, intakeEnv)).toMatchObject({ ok: true, publicIntakeOnly: true });
    const remote = { SMOKE_EXPECTED_DIRECTORY_MODE: 'local', SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY: '1' };
    expect((await health(intake, remote)).ok).toBe(true);
    expect((await health(local, remote)).ok).toBe(false);
    for (const env of [{}, { DIRECTORY_SOURCE: 'local' }, { ...intakeEnv, DIRECTORY_PUBLIC_INTAKE_ONLY: '0' }]) {
      expect((await health(intake, env)).ok).toBe(false);
      expect((await health({ ...local, publicIntakeOnly: true }, env)).ok).toBe(false);
    }
    expect((await health({ ...snapshot, publicIntakeOnly: true }, { DIRECTORY_SOURCE: 'snapshot' })).ok).toBe(false);
    expect((await health({ ...local, publicIntakeOnly: false })).ok).toBe(true);
    for (const bad of [
      { DIRECTORY_PUBLIC_INTAKE_ONLY: '1' },
      { ...intakeEnv, DIRECTORY_SOURCE: 'database' },
      { ...intakeEnv, DIRECTORY_SOURCE: 'snapshot' },
      { ...intakeEnv, DIRECTORY_PUBLIC_INTAKE_ONLY: 'true' },
      { ...intakeEnv, SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY: '0' },
      { ...remote, DIRECTORY_SOURCE: 'snapshot' },
      { ...remote, DIRECTORY_PUBLIC_INTAKE_ONLY: '0' },
      { ...remote, SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY: 'yes' },
    ]) expect(() => buildSmokeChecks(bad)).toThrow(/intake/i);
  });

  it.each([
    ['missing intake marker', { publicIntakeOnly: undefined }],
    ['false intake marker', { publicIntakeOnly: false }],
    ['string marker', { publicIntakeOnly: 'true' }],
    ['hosted backend', { mode: 'database' }],
    ['read only', { readOnly: true }],
    ['missing account marker', { checks: { postgres: passing, writes: passing } }],
    ['live accounts', { checks: local.checks }],
    ['optional accounts up', { checks: { ...intake.checks, accountService: { required: false, ok: true } } }],
    ['required accounts down', { checks: { ...intake.checks, accountService: { required: true, ok: false } } }],
    ['missing writes', { checks: { ...intake.checks, writes: null } }],
    ['optional database', { checks: { ...intake.checks, postgres: { required: false, ok: true } } }],
    ['disabled database', { checks: { ...intake.checks, postgres: paused } }],
    ['failed writes', { checks: { ...intake.checks, writes: { ok: false, required: true } } }],
    ['live Google login', { checks: { ...intake.checks, loginGoogle: { ok: true, required: false } } }],
    ['live email login', { checks: { ...intake.checks, loginEmail: { ok: true, required: false } } }],
  ])('rejects an unsafe public intake release with %s', async (_reason, overrides) => {
    expect((await health({ ...intake, ...overrides }, intakeEnv)).ok).toBe(false);
  });

  it('checks public intake forms and blocked surfaces with anonymous GETs only', async () => {
    const checks = buildSmokeChecks(intakeEnv).filter((c) => c.id.startsWith('dev:intake-'));
    const seen = [];
    const fetchImpl = async (url, init) => {
      expect(init.method || 'GET').toBe('GET');
      expect(init.body).toBeUndefined();
      expect(init.redirect).toBe('manual');
      const path = new URL(url).pathname;
      seen.push(path);
      if (path.endsWith('/contact')) {
        return textResponse('<main data-dpl-id="release"><form id="contact-message-form"></form></main>');
      }
      const headers = { 'retry-after': '120' };
      if (path.startsWith('/api/')) return Response.json({ ok: false }, { status: 503, headers });
      const body = path === '/advertise'
        ? '<h1>Advertising is paused</h1><a href="/contact#contact-message">Ask a question</a>'
        : 'Accounts and listing changes are paused';
      return textResponse(body, {
        status: 503, headers: { ...headers, 'content-type': 'text/html' },
      });
    };
    const report = await runSmokeChecks({ checks, env: intakeEnv, ...options, fetchImpl });
    expect(report.results.filter((r) => !r.ok)).toEqual([]);
    expect(seen.sort()).toEqual(['/contact', '/zh/contact', '/auth/login', '/add-business', '/advertise',
      '/api/admin/inquiries', '/api/directory/listing-plans/checkout', '/api/directory/ads/checkout',
      '/api/report', '/api/newsletter/subscribe', '/api/auth/login'].sort());
    expect(buildSmokeChecks({ DIRECTORY_SOURCE: 'local', SMOKE_SKIP_PUBLIC_DOMAINS: '1' })).toHaveLength(10);
    expect(buildSmokeChecks(intakeEnv)).toHaveLength(21);
  });

  it('rejects missing intake forms, blocked navigation and generic failures on held paths', async () => {
    const run = (id, response) => runSmokeCheck(checkById(intakeEnv, id), {
      ...options, fetchImpl: async () => response,
    });
    for (const id of ['intake-contact', 'intake-chinese-contact']) {
      expect((await run(id, textResponse('<main data-dpl-id="release"></main>'))).ok).toBe(false);
    }
    for (const path of ['/auth/login', '/zh/add-business', '/advertise', '/dashboard', '/admin', '/newsletter']) {
      const html = '<main data-dpl-id="release">ChineseArizona Showing 1-24 of 229<a href="' + path + '">link</a></main>';
      expect((await run('business-directory', textResponse(html))).errors).toContain(
        'Found a link to a paused account, owner, advertising or newsletter page'
      );
    }
    for (const body of [
      'Accounts and listing changes are paused<a href="/contact#contact-message">Ask a question</a>',
      '<h1>Advertising is paused</h1><a href="/contact">Ask a question</a>',
    ]) {
      const response = textResponse(body, { status: 503, headers: { 'retry-after': '120', 'content-type': 'text/html' } });
      expect((await run('intake-paused-advertise', response)).ok).toBe(false);
    }
    for (const response of [Response.json({ ok: false }), Response.json({ ok: false }, { status: 503 }),
      Response.json({ ok: true }, { status: 503, headers: { 'retry-after': '60' } })]) {
      expect((await run('intake-paused-ads', response)).ok).toBe(false);
    }
  });

  it('retains the legacy route set and accepts health without source metadata by default', async () => {
    expect(buildSmokeChecks({ SMOKE_SKIP_PUBLIC_DOMAINS: '1' })).toHaveLength(9);
    expect((await health(common, {})).ok).toBe(true);
    expect((await health(common)).ok).toBe(false);
  });

  it('prioritizes the stated promotion target and rejects invalid gate configuration', async () => {
    const env = { DIRECTORY_SOURCE: 'snapshot', SMOKE_EXPECTED_DIRECTORY_MODE: 'local' };
    expect(await health(local, env)).toMatchObject({ ok: true, mode: 'local', readOnly: false });
    expect((await health(snapshot, env)).errors).toContain('Directory mode snapshot does not match expected local');
    expect(() => buildSmokeChecks({ DIRECTORY_SOURCE: 'snapsh0t' })).toThrow(/directory mode/);
    for (const value of ['0', '-1', '1.5', 'NaN']) {
      expect(() => buildSmokeChecks({ ...env, SMOKE_MIN_DIRECTORY_COUNT: value })).toThrow(/positive integer/);
    }
  });

  it.each([
    ['read-only', { readOnly: true }],
    ['missing readOnly', { readOnly: undefined }],
    ['mode mismatch', { mode: 'database' }],
    ['missing writes', { checks: { postgres: passing } }],
    ['paused writes', { checks: { postgres: passing, writes: paused } }],
    ['optional writes', { checks: { postgres: passing, writes: { ok: true, required: false } } }],
    ['missing postgres', { checks: { writes: passing } }],
    ['failed postgres', { checks: { postgres: { ok: false, required: true }, writes: passing } }],
    ['missing account check', { checks: { postgres: passing, writes: passing } }],
    ['optional account check', { checks: { ...local.checks, accountService: { ok: true, required: false } } }],
    ['disabled accounts', { checks: { ...local.checks, accountService: paused } }],
    ['required account outage', {
      checks: { ...local.checks, accountService: { ok: false, required: true } },
    }],
  ])('rejects a falsely healthy local deployment with %s', async (_reason, overrides) => {
    expect((await health({ ...local, ...overrides })).ok).toBe(false);
  });

  it('requires the hosted database probes for an explicit hosted recovery', async () => {
    const env = { SMOKE_EXPECTED_DIRECTORY_MODE: 'database' };
    const hosted = { ...common, mode: 'database', readOnly: false };
    expect((await health(hosted, env)).ok).toBe(false);
    const checks = { supabasePublic: passing, supabaseReachable: passing };
    expect((await health({ ...hosted, checks }, env)).ok).toBe(true);
  });

  it.each([
    ['read-write', { readOnly: false }],
    ['writable probe', { checks: { ...snapshot.checks, writes: passing } }],
    ['missing pause', { checks: { publicSnapshot: passing } }],
    ['missing probe', { checks: { writes: paused } }],
    ['missing metadata', { snapshot: null }],
    ['zero rows', { snapshot: { ...snapshot.snapshot, rows: 0 } }],
    ['invalid date', { snapshot: { rows: 1, generatedAt: 'bad' } }],
    ['missing time', { snapshot: { rows: 1, generatedAt: new Date().toISOString().slice(0, 10) } }],
    ['expired', { snapshot: { rows: 1, generatedAt: new Date(Date.now() - 31 * 86_400_000).toISOString() } }],
    ['future date', { snapshot: { rows: 1, generatedAt: new Date(Date.now() + 600_000).toISOString() } }],
  ])('rejects an invalid snapshot despite HTTP 200 and ok=true (%s)', async (_reason, overrides) => {
    const result = await health({ ...snapshot, ...overrides }, { DIRECTORY_SOURCE: 'snapshot' });
    expect(result.ok).toBe(false);
  });

  it('checks rendered counts and the paused banner in both languages without weakening city checks', async () => {
    const env = { DIRECTORY_SOURCE: 'snapshot', SMOKE_MIN_DIRECTORY_COUNT: '2' };
    const city = buildSmokeChecks(env).find((check) => check.id === 'ChineseAustin:business-directory');
    expect(city.minDirectoryCount).toBe(200);
    expect(extractDirectoryCounts('Showing 1-9 of 20 Showing 1-24 of 1 Showing 1-0 of 0')).toEqual([]);
    for (const [id, count, notice] of [
      ['business-directory', 'Showing 1-1 of 1', 'Account changes are paused.'],
      ['chinese-business-directory', '顯示 1-1，共 1 筆', '帳號與資料更新暫停'],
    ]) {
      const html = '<main data-dpl-id="release">ChineseArizona ' + count + '</main>';
      const run = (config, body) => runSmokeCheck(checkById(config, id), {
        ...options, fetchImpl: async () => textResponse(body),
      });
      expect((await run(env, html)).errors).toContain('Missing required text: ' + notice);
      expect((await run(env, html + notice)).errors).toContain('Directory count 1 is below required minimum 2');
      expect((await run({ DIRECTORY_SOURCE: 'local' }, html + notice)).errors)
        .toContain('Found forbidden text: ' + notice);
    }
  });

  it('accepts a one-row staged snapshot with retryable, non-mutating pause checks', async () => {
    const env = {
      SMOKE_BASE_URL: 'https://dev.example.com',
      SMOKE_SKIP_PUBLIC_DOMAINS: '1',
      SMOKE_EXPECTED_DIRECTORY_MODE: 'snapshot',
    };
    const fetchImpl = async (url, init) => {
      expect(init.method ?? 'GET').toBe('GET');
      const path = new URL(url).pathname;
      const headers = { 'retry-after': '120' };
      switch (path) {
        case '/en':
        case '/directory':
          return textResponse('', { status: 308, headers: { location: path === '/en' ? '/' : '/business' } });
        case '/api/health':
          return Response.json(snapshot);
        case '/add-business':
          return textResponse('Accounts and listing changes are paused', {
            status: 503, headers: { ...headers, 'content-type': 'text/html' },
          });
        case '/api/directory/inquiries':
          return Response.json({ ok: false, message: 'Directory changes are paused.' }, { status: 503, headers });
        case '/robots.txt':
          return new Response('Sitemap: https://dev.example.com/sitemap.xml');
        case '/sitemap.xml':
          return textResponse('/business', { headers: { 'content-type': 'application/xml' } });
        default:
          return textResponse('<main data-dpl-id="release">ChineseArizona ' + (
            path === '/zh/business' ? '顯示 1-1，共 1 筆 帳號與資料更新暫停' : 'Showing 1-1 of 1 Account changes are paused.'
          ) + '</main>');
      }
    };
    const report = await runSmokeChecks({ env, fetchImpl, ...options });
    expect(report.results.filter((result) => !result.ok)).toEqual([]);
    expect(report.summary).toEqual({ total: 12, passed: 12, failed: 0 });
  });

  it('distinguishes an intentional pause from a generic outage or an open write surface', async () => {
    const check = checkById({ DIRECTORY_SOURCE: 'snapshot' }, 'paused-inquiries');
    const body = { ok: false, message: 'Directory changes are paused.' };
    const headers = { 'retry-after': '60' };
    for (const response of [
      Response.json(body, { status: 503 }),
      Response.json(body, { status: 200, headers }),
      Response.json({ ...body, ok: true }, { status: 503, headers }),
      textResponse('Service unavailable', { status: 503, headers }),
    ]) {
      const result = await runSmokeCheck(check, { ...options, fetchImpl: async () => response });
      expect(result.ok).toBe(false);
    }
  });
});
