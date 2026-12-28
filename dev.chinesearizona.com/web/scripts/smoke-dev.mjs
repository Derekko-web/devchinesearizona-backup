#!/usr/bin/env node

import { pathToFileURL } from 'node:url';

const DEFAULT_BASE_URL = 'https://dev.chinesearizona.com';
const DEFAULT_TIMEOUT_MS = 15_000;
const MIN_CITY_DIRECTORY_COUNT = 200;
const REQUIRED_DIRECTORY_PROBES = {
  database: ['supabasePublic', 'supabaseReachable'],
  local: ['postgres', 'writes', 'accountService'],
  snapshot: ['publicSnapshot'],
};

const ARIZONA_FALLBACK_MARKERS = [
  'Phoenix, AZ',
  'Chandler, AZ',
  'Tempe, AZ',
  'Scottsdale, AZ',
  'Gilbert, AZ',
  'Mesa, AZ',
  'AZ 850',
  'AZ 852',
  'AZ 853',
];

export function normalizeOrigin(value) {
  return value.replace(/\/+$/, '');
}

export function parseBooleanFlag(value) {
  if (value === undefined) {
    return false;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

export function extractDirectoryCounts(body, locale = 'en') {
  const pattern = locale === 'zh'
    ? /顯示\s+1-(\d+)，共\s+(\d+)\s+筆/g
    : /Showing\s+1-(\d+)\s+of\s+(\d+)/g;
  const counts = [];
  for (const [, end, total] of body.matchAll(pattern)) {
    const count = Number(total);
    if (Number.isSafeInteger(count) && count > 0 && Number(end) === Math.min(24, count)) {
      counts.push(count);
    }
  }
  return counts;
}

export function extractDeployIds(body) {
  const ids = new Set();

  for (const match of body.matchAll(/data-dpl-id="([^"]+)"/g)) {
    ids.add(match[1]);
  }

  for (const match of body.matchAll(/[?&]dpl=([a-f0-9]{7,40})(?![a-zA-Z0-9_-])/g)) {
    ids.add(match[1]);
  }

  return Array.from(ids);
}

function expectedGitShaFromEnv(env) {
  return (
    env.SMOKE_EXPECTED_GIT_SHA ||
    env.DEPLOY_SHA ||
    env.GIT_SHA ||
    env.NEXT_PUBLIC_GIT_SHA ||
    undefined
  );
}

function expectedDirectoryModeFromEnv(env) {
  const mode = env.SMOKE_EXPECTED_DIRECTORY_MODE?.trim() || env.DIRECTORY_SOURCE?.trim();
  if (!mode) return undefined;
  if (!Object.hasOwn(REQUIRED_DIRECTORY_PROBES, mode)) {
    throw new Error('Expected directory mode must be local, snapshot or database.');
  }
  return mode;
}

function expectedIntakeFromEnv(env, mode) {
  const selected = env.DIRECTORY_PUBLIC_INTAKE_ONLY || '';
  const expected = env.SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY || '';
  if (![selected, expected].every((flag) => ['', '0', '1'].includes(flag)) ||
      (selected && expected && selected !== expected)) {
    throw new Error('Invalid or conflicting public intake setting.');
  }
  const enabled = (expected || selected) === '1';
  if (enabled && (mode !== 'local' || (env.DIRECTORY_SOURCE && env.DIRECTORY_SOURCE !== 'local'))) {
    throw new Error('Public intake requires local directory mode.');
  }
  return enabled;
}

function intakeChecks(origin) {
  // Probe the middleware with anonymous GETs only. Do not call a callback,
  // submit a lead, follow a redirect or consume a one-time token.
  const closed = [
    ['login', '/auth/login'],
    ['owner', '/add-business'],
    ['advertise', '/advertise'],
    ['admin', '/api/admin/inquiries'],
    ['plans', '/api/directory/listing-plans/checkout'],
    ['ads', '/api/directory/ads/checkout'],
    ['report', '/api/report'],
    ['newsletter', '/api/newsletter/subscribe'],
    ['auth', '/api/auth/login'],
  ];
  return [
    ...['', '/zh'].map((prefix) => route(origin, prefix + '/contact', {
      id: prefix ? 'dev:intake-chinese-contact' : 'dev:intake-contact',
      requiredText: ['id="contact-message-form"'],
      expectedContentType: 'text/html',
    })),
    ...closed.map(([label, path]) => {
      const api = path.startsWith('/api/');
      return route(origin, path, {
        id: 'dev:intake-paused-' + label,
        kind: 'text',
        expectedStatuses: [503],
        followRedirects: false,
        expectPaused: true,
        expectedContentType: api ? 'application/json' : 'text/html',
        requiredText: path === '/advertise'
          ? ['Advertising is paused', 'href="/contact#contact-message"']
          : api ? [] : ['Accounts and listing changes are paused'],
      });
    }),
  ];
}

function directoryChecks(origin, mode, env) {
  if (!mode) {
    // Older deployments predate both the mode field and the read-only banner.
    return [route(origin, '/business', {
      id: 'dev:business-directory',
      requiredText: ['ChineseArizona', 'Showing 1-24'],
    })];
  }

  const snapshot = mode === 'snapshot';
  const minimum = Number(env.SMOKE_MIN_DIRECTORY_COUNT || (snapshot ? 1 : 24));
  if (!Number.isSafeInteger(minimum) || minimum <= 0) {
    throw new Error('SMOKE_MIN_DIRECTORY_COUNT must be a positive integer.');
  }
  const checks = ['en', 'zh'].map((locale) => {
    const zh = locale === 'zh';
    const notice = zh ? '帳號與資料更新暫停' : 'Account changes are paused.';
    return route(origin, zh ? '/zh/business' : '/business', {
      id: zh ? 'dev:chinese-business-directory' : 'dev:business-directory',
      locale,
      minDirectoryCount: minimum,
      requiredText: snapshot ? ['ChineseArizona', notice] : ['ChineseArizona'],
      forbiddenText: snapshot ? [] : [notice],
    });
  });

  if (snapshot) {
    // Read the middleware responses with GET. Never submit a form or create a lead.
    const paused = {
      kind: 'text',
      expectedStatuses: [503],
      followRedirects: false,
      expectPaused: true,
    };
    checks.push(
      route(origin, '/add-business', {
        ...paused,
        id: 'dev:paused-owner-page',
        expectedContentType: 'text/html',
        requiredText: ['Accounts and listing changes are paused'],
      }),
      route(origin, '/api/directory/inquiries', {
        ...paused,
        id: 'dev:paused-inquiries',
        expectedContentType: 'application/json',
        requiredText: ['Directory changes are paused.'],
      })
    );
  }
  return checks;
}

function timeoutMsFromEnv(env) {
  const timeoutMs = Number(env.SMOKE_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  return Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS;
}

function userAgentFromEnv(env) {
  return env.SMOKE_USER_AGENT || 'ChineseArizona closed-loop smoke check';
}

function route(origin, path, options = {}) {
  return {
    expectedStatuses: [200],
    followRedirects: true,
    kind: 'html',
    origin,
    path,
    ...options,
  };
}

function redirect(origin, path, expectedLocationPath, id) {
  return {
    expectedLocationPath,
    expectedStatuses: [301, 302, 307, 308],
    followRedirects: false,
    id,
    kind: 'redirect',
    origin,
    path,
  };
}

function citySiteChecks({ brand, detail, directoryCities, directoryOrigin, newsPath, sitemapNeedle }) {
  return [
    route(directoryOrigin, '/', {
      id: `${brand}:home`,
      requiredText: [brand],
    }),
    route(directoryOrigin, '/business', {
      forbiddenText: ARIZONA_FALLBACK_MARKERS,
      id: `${brand}:business-directory`,
      minDirectoryCount: MIN_CITY_DIRECTORY_COUNT,
      requiredText: [brand, 'Showing 1-24', ...directoryCities],
    }),
    redirect(directoryOrigin, '/directory', '/business', `${brand}:directory-redirect`),
    route(directoryOrigin, detail.path, {
      forbiddenText: ARIZONA_FALLBACK_MARKERS,
      id: `${brand}:business-detail`,
      requiredText: [detail.name, detail.city],
    }),
    route(directoryOrigin, newsPath, {
      id: `${brand}:news-index`,
      requiredText: [brand],
    }),
    route(directoryOrigin, '/robots.txt', {
      checkDeployId: false,
      expectedContentType: 'text/plain',
      id: `${brand}:robots`,
      kind: 'text',
      requiredText: [`Sitemap: ${directoryOrigin}/sitemap.xml`],
    }),
    route(directoryOrigin, '/sitemap.xml', {
      checkDeployId: false,
      expectedContentType: 'application/xml',
      id: `${brand}:sitemap`,
      kind: 'text',
      requiredText: [directoryOrigin, sitemapNeedle],
    }),
  ];
}

// The three peer sites can move independently of Arizona. A missing pin
// must never turn their checks into an unversioned availability test.
const peers = [
  {
    key: 'AUSTIN', origin: 'https://chineseaustin.com', brand: 'ChineseAustin',
    detail: { city: 'Austin', name: 'House of Three Gorges', path: '/business/house-of-three-gorges-austin' },
    directoryCities: ['Austin', 'Round Rock'],
  },
  {
    key: 'LOS_ANGELES', origin: 'https://chineselosangeles.com', brand: 'ChineseLosAngeles',
    detail: { city: 'Alhambra', name: 'Lunasia', path: '/business/lunasia-dim-sum-house-alhambra' },
    directoryCities: ['Los Angeles', 'Alhambra'],
  },
  {
    key: 'SF_BAY', origin: 'https://chinesesfbay.com', brand: 'ChineseSFBay',
    detail: { city: 'Oakland', name: 'Asian Health Services', path: '/business/asian-health-services-oakland' },
    directoryCities: ['San Francisco', 'Oakland'],
  },
];

function cityChecks(env) {
  const routing = env.SMOKE_CITY_ROUTING ?? 'shared';
  if (!['shared', 'separate'].includes(routing)) throw new Error('Invalid SMOKE_CITY_ROUTING');
  const separate = routing === 'separate';
  const skip = parseBooleanFlag(env.SMOKE_SKIP_PUBLIC_DOMAINS);
  if (separate && skip) throw new Error('Cannot skip separately routed cities');
  return peers.flatMap((peer) => {
    const key = `SMOKE_${peer.key}_GIT_SHA`;
    const pin = env[key];
    if (separate && !/^[a-f0-9]{40}$/.test(pin ?? '')) throw new Error(`Expected full ${key}`);
    if (!separate && pin !== undefined) throw new Error(`${key} requires separate city routing`);
    if (skip) return [];
    const directoryOrigin = normalizeOrigin(env[`SMOKE_${peer.key}_URL`] || peer.origin);
    if (separate && directoryOrigin !== peer.origin) throw new Error(`Expected ${peer.origin}`);
    const checks = citySiteChecks({
      ...peer, directoryOrigin, newsPath: '/news', sitemapNeedle: peer.detail.path,
    });
    return separate
      ? checks.map((check) => ({ ...check, pinnedCitySha: pin, followRedirects: false }))
      : checks;
  });
}

// Imported by Deploy Prod before selecting a release. Older runners without
// this contract cannot safely recheck an independently routed rollback.
export function pinnedCityChecks(env = process.env) {
  if (env.SMOKE_CITY_ROUTING !== 'separate') throw new Error('Separate city routing required');
  return cityChecks(env);
}

export function buildSmokeChecks(env = process.env) {
  const baseUrl = normalizeOrigin(env.SMOKE_BASE_URL || env.DEV_SITE_URL || DEFAULT_BASE_URL);
  const expectedDirectoryMode = expectedDirectoryModeFromEnv(env);
  const expectedPublicIntakeOnly = expectedIntakeFromEnv(env, expectedDirectoryMode);
  if (env.SMOKE_CITY_ROUTING === 'separate' && !/^[a-f0-9]{40}$/.test(expectedGitShaFromEnv(env) ?? '')) {
    throw new Error('Separate city routing also requires a full Arizona revision');
  }

  const checks = [
    route(baseUrl, '/', {
      id: 'dev:home',
      requiredText: ['ChineseArizona'],
    }),
    // English pages live at the unprefixed URL; /en permanently redirects there.
    redirect(baseUrl, '/en', '/', 'dev:english-home-redirect'),
    route(baseUrl, '/zh', {
      id: 'dev:chinese-home',
      requiredText: ['ChineseArizona'],
    }),
    ...directoryChecks(baseUrl, expectedDirectoryMode, env),
    ...(expectedPublicIntakeOnly ? intakeChecks(baseUrl) : []),
    redirect(baseUrl, '/directory', '/business', 'dev:directory-redirect'),
    route(baseUrl, '/news', {
      id: 'dev:news',
      requiredText: ['ChineseArizona'],
    }),
    route(baseUrl, '/api/health', {
      checkDeployId: false,
      expectedDirectoryMode,
      expectedPublicIntakeOnly,
      followRedirects: !expectedDirectoryMode,
      id: 'dev:health',
      kind: 'health',
    }),
    route(baseUrl, '/robots.txt', {
      checkDeployId: false,
      expectedContentType: 'text/plain',
      id: 'dev:robots',
      kind: 'text',
      requiredText: ['Sitemap:', '/sitemap.xml'],
    }),
    route(baseUrl, '/sitemap.xml', {
      checkDeployId: false,
      expectedContentType: 'application/xml',
      id: 'dev:sitemap',
      kind: 'text',
      requiredText: ['/business'],
    }),
  ];

  if (expectedPublicIntakeOnly) {
    for (const check of checks) {
      if (check.kind !== 'html') continue;
      check.checkIntakeLinks = true;
      check.followRedirects = false;
    }
  }
  return [...checks, ...cityChecks(env)];
}

function withTimeout(timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    stop: () => clearTimeout(timeout),
  };
}

function expectedStatusOk(status, expectedStatuses) {
  return expectedStatuses.includes(status);
}

function contentTypeOk(contentType, expectedContentType) {
  if (!expectedContentType) {
    return true;
  }

  return contentType?.toLowerCase().includes(expectedContentType.toLowerCase());
}

function checkDeployIdShouldRun(check) {
  return check.checkDeployId !== false && check.kind === 'html';
}

function addTextAssertions(result, body, check) {
  if (check.checkIntakeLinks && /\b(?:href|action)\s*=\s*["']\/(?:zh\/)?(?:auth|dashboard|admin|add-business|advertise|profile|newsletter)(?=[/"'?#])/i.test(body)) {
    result.errors.push('Found a link to a paused account, owner, advertising or newsletter page');
  }
  for (const expectedText of check.requiredText || []) {
    if (!body.includes(expectedText)) {
      result.errors.push(`Missing required text: ${expectedText}`);
    }
  }

  for (const forbiddenText of check.forbiddenText || []) {
    if (body.includes(forbiddenText)) {
      result.errors.push(`Found forbidden text: ${forbiddenText}`);
    }
  }

  if (check.minDirectoryCount !== undefined) {
    const counts = extractDirectoryCounts(body, check.locale);
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    result.directoryCounts = counts;
    result.maxDirectoryCount = maxCount;

    if (maxCount < check.minDirectoryCount) {
      result.errors.push(
        `Directory count ${maxCount} is below required minimum ${check.minDirectoryCount}`
      );
    }
  }

  if (checkDeployIdShouldRun(check)) {
    const deployIds = extractDeployIds(body);
    result.deployIds = deployIds;

    if (result.expectedGitSha && !deployIds.includes(result.expectedGitSha)) {
      result.errors.push(`HTML deploy id does not include expected SHA ${result.expectedGitSha}`);
    }
    if (check.pinnedCitySha && deployIds.some((id) => id !== check.pinnedCitySha)) {
      result.errors.push('Unexpected deployment ID on a separately routed city page');
    }
  }
}

async function readBody(response, kind) {
  if (kind === 'health') {
    return response.json();
  }

  return response.text();
}

function addModeAssertions(result, body, expected, intakeOnly) {
  const snapshot = expected === 'snapshot';
  result.expectedDirectoryMode = expected;
  result.mode = body.mode;
  result.readOnly = body.readOnly;
  if (body.mode !== expected) {
    result.errors.push(`Directory mode ${body.mode} does not match expected ${expected}`);
  }
  if (body.readOnly !== snapshot) {
    result.errors.push(`Expected readOnly=${snapshot} for directory mode ${expected}`);
  }
  if (intakeOnly) {
    const account = body.checks?.accountService;
    if (expected !== 'local' || account?.required !== false || account.ok !== false) {
      result.errors.push('Public intake must report disabled local accounts');
    }
    if (body.checks?.loginEmail?.ok === true || body.checks?.loginGoogle?.ok === true) {
      result.errors.push('Public intake must keep both sign-in options disabled');
    }
  }
  for (const name of intakeOnly ? ['postgres', 'writes'] : REQUIRED_DIRECTORY_PROBES[expected]) {
    const probe = body.checks?.[name];
    if (probe?.required !== true || probe.ok !== true) {
      result.errors.push(`Expected a passing required health check for ${name}`);
    }
  }

  const writes = body.checks?.writes;
  if (expected === 'database' && writes?.ok === false) {
    result.errors.push('Directory writes are paused');
  }
  if (!snapshot) return;
  if (writes?.ok !== false || writes.required !== false) {
    result.errors.push('Snapshot must report paused writes');
  }
  const { rows, generatedAt } = body.snapshot || {};
  result.snapshotRows = rows;
  result.snapshotGeneratedAt = generatedAt;
  if (!Number.isSafeInteger(rows) || rows <= 0) {
    result.errors.push('Snapshot row count is missing or invalid');
  }
  // Match the export reader's 30-day limit and five minutes of allowed clock skew.
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
  const age = typeof generatedAt === 'string' && timestamp.test(generatedAt)
    ? Date.now() - Date.parse(generatedAt)
    : NaN;
  if (!Number.isFinite(age) || age < -300_000 || age > 30 * 86_400_000) {
    result.errors.push('Snapshot date is missing, invalid or outside the freshness window');
  }
}

function addHealthAssertions(result, body, expectedGitSha, expectedMode, intakeOnly = false) {
  result.healthOk = body.ok === true;
  result.gitSha = body.gitSha;
  result.buildTime = body.buildTime;
  result.uptimeSeconds = body.uptimeSeconds;

  if (!result.healthOk) {
    result.errors.push('Health endpoint returned ok=false');
  }
  if (body.publicIntakeOnly !== undefined || intakeOnly) {
    result.publicIntakeOnly = body.publicIntakeOnly;
    if (body.publicIntakeOnly !== intakeOnly || (intakeOnly && expectedMode !== 'local')) {
      result.errors.push('Public intake mode does not match the expected release');
    }
  }
  if (expectedMode) addModeAssertions(result, body, expectedMode, intakeOnly);

  if (expectedGitSha && body.gitSha !== expectedGitSha) {
    result.errors.push(`Health gitSha ${body.gitSha} does not match expected ${expectedGitSha}`);
  }

  if (!body.buildTime || body.buildTime === 'unknown' || Number.isNaN(Date.parse(body.buildTime))) {
    result.errors.push('Health buildTime is missing or invalid');
  }

  for (const [name, check] of Object.entries(body.checks || {})) {
    if (check?.required && !check.ok) {
      result.errors.push(`Required health check failed: ${name}`);
    }
  }
}

function addRedirectAssertions(result, response, check) {
  const location = response.headers.get('location') || '';
  result.location = location;

  if (!location) {
    result.errors.push('Redirect response did not include a location header');
    return;
  }

  const target = new URL(location, check.origin);
  const locationPath = target.pathname;
  result.locationPath = locationPath;
  if (check.pinnedCitySha && target.origin !== check.origin) {
    result.errors.push('City redirect changed origin');
  }

  if (locationPath !== check.expectedLocationPath) {
    result.errors.push(
      `Redirect location ${locationPath} does not match ${check.expectedLocationPath}`
    );
  }
}

export async function runSmokeCheck(check, options) {
  const { fetchImpl, timeoutMs, userAgent } = options;
  const expectedGitSha = check.pinnedCitySha ?? options.expectedGitSha;
  const url = `${check.origin}${check.path}`;
  const timer = withTimeout(timeoutMs);
  const startedAt = Date.now();
  const result = {
    durationMs: 0,
    errors: [],
    expectedGitSha,
    id: check.id || `${check.origin}${check.path}`,
    kind: check.kind,
    ok: false,
    path: check.path,
    url,
  };

  try {
    const response = await fetchImpl(url, {
      headers: {
        'user-agent': userAgent,
      },
      redirect: check.followRedirects ? 'follow' : 'manual',
      signal: timer.signal,
    });

    result.durationMs = Date.now() - startedAt;
    result.status = response.status;
    result.finalUrl = response.url || url;

    if (!expectedStatusOk(response.status, check.expectedStatuses)) {
      result.errors.push(
        `Status ${response.status} did not match expected ${check.expectedStatuses.join(', ')}`
      );
    }

    const contentType = response.headers.get('content-type') || '';
    result.contentType = contentType;

    if (!contentTypeOk(contentType, check.expectedContentType)) {
      result.errors.push(
        `Content-Type ${contentType || '(missing)'} did not include ${check.expectedContentType}`
      );
    }

    if (check.kind === 'redirect') {
      addRedirectAssertions(result, response, check);
    } else {
      const body = await readBody(response, check.kind);

      if (check.kind === 'health') {
        addHealthAssertions(result, body, expectedGitSha, check.expectedDirectoryMode, check.expectedPublicIntakeOnly);
      } else {
        addTextAssertions(result, body, check);
        if (check.expectPaused) {
          if (!/^[1-9]\d*$/.test(response.headers.get('retry-after') || '')) {
            result.errors.push('Paused response must include a positive Retry-After delay');
          }
          if (check.expectedContentType === 'application/json' && JSON.parse(body)?.ok !== false) {
            result.errors.push('Paused API must return ok=false');
          }
        }
      }
    }
  } catch (error) {
    result.durationMs = Date.now() - startedAt;
    result.errors.push(error instanceof Error ? error.message : String(error));
  } finally {
    timer.stop();
  }

  result.ok = result.errors.length === 0;
  return result;
}

export async function runSmokeChecks(options = {}) {
  const env = options.env || process.env;
  const checks = options.checks || buildSmokeChecks(env);
  const expectedGitSha = options.expectedGitSha || expectedGitShaFromEnv(env);
  const timeoutMs = options.timeoutMs || timeoutMsFromEnv(env);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const userAgent = options.userAgent || userAgentFromEnv(env);

  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required to run smoke checks.');
  }

  const results = await Promise.all(
    checks.map((check) =>
      runSmokeCheck(check, {
        expectedGitSha,
        fetchImpl,
        timeoutMs,
        userAgent,
      })
    )
  );
  const failed = results.filter((result) => !result.ok);

  return {
    checkedAt: new Date().toISOString(),
    expectedGitSha,
    ok: failed.length === 0,
    results,
    summary: {
      failed: failed.length,
      passed: results.length - failed.length,
      total: results.length,
    },
  };
}

function isMainModule() {
  return process.argv[1] ? import.meta.url === pathToFileURL(process.argv[1]).href : false;
}

if (isMainModule()) {
  const result = await runSmokeChecks();
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

  if (!result.ok) {
    process.exitCode = 1;
  }
}
