import { resolve } from 'node:path';

import { publicFinding } from './issue-sync.mjs';
import { routeResultHealthy } from './route-check.mjs';
import { recentServerErrorLines } from './access-log-health.mjs';
import { evaluatePm2Health, pm2ProcessState } from './pm2-health.mjs';
import { defaultRuntimeLogPatterns, hasRuntimeLogPattern } from './runtime-log.mjs';

// Production (chinesearizona.com) runs on the same VPS as dev, deployed by the
// manual Deploy Prod workflow. These checks give it its own issue keys, titles,
// and `loop/prod` label so dev and production issues never touch each other.
export const PROD_PROCESS_NAME = 'main-chinesearizona';

export const prodSmokeRoutes = ['/', '/en', '/zh', '/directory', '/arizona-news', '/api/health'];

export const prodFindingKeys = [
  'prod-nginx-5xx',
  'prod-pm2-missing',
  'prod-pm2-restarts',
  'prod-runtime-errors',
  'prod-smoke',
];

// Collection and synchronization share the same scope. Skipping private
// samples must not close an existing issue as if that check had recovered.
export function prodScope(env = process.env) {
  const scope = env.CLOSED_LOOP_PROD_SCOPE ?? 'shared';
  if (scope === 'public') return { privateChecks: false, keys: ['prod-smoke'] };
  if (scope === 'shared') return { privateChecks: true, keys: prodFindingKeys };
  throw new Error('CLOSED_LOOP_PROD_SCOPE must be shared or public');
}

// CLOSED_LOOP_BASE_URL and the other unprefixed settings belong to dev, so
// production only reads CLOSED_LOOP_PROD_* overrides.
export function prodSettings(env = process.env, { appRoot }) {
  return {
    accessLog: env.CLOSED_LOOP_PROD_ACCESS_LOG || '/var/www/chinesearizona.com/logs/access.log',
    baseUrl: (env.CLOSED_LOOP_PROD_BASE_URL || 'https://chinesearizona.com').replace(/\/+$/, ''),
    pm2ErrorLog:
      env.CLOSED_LOOP_PROD_PM2_ERROR_LOG || '/home/derek/.pm2/logs/main-chinesearizona-error.log',
    pm2StateFile:
      env.CLOSED_LOOP_PROD_PM2_STATE_FILE || resolve(appRoot, 'logs/closed-loop-prod-pm2-state.json'),
    runtimeLogStateFile:
      env.CLOSED_LOOP_PROD_PM2_ERROR_LOG_STATE_FILE ||
      resolve(appRoot, 'logs/closed-loop-prod-runtime-log-state.json'),
  };
}

export function smokeFindings(results, key = 'smoke') {
  const failures = results.filter((result) => !routeResultHealthy(result));
  return failures.length ? [publicFinding(key, {
    count: failures.length,
    modeMismatch: failures.some((result) => result.modeMismatch === true),
  })] : [];
}

export function prodSmokeFindings(results) {
  return smokeFindings(results, 'prod-smoke');
}

// `pm2Output` is the raw `pm2 jlist` text. An unreadable list is a PM2 daemon
// problem that the dev `pm2-unreadable` finding already reports, so production
// stays quiet rather than opening a second issue for the same cause.
export function prodPm2Findings(pm2Output, options = {}) {
  let processes;
  try {
    processes = JSON.parse(pm2Output);
  } catch {
    return { findings: [], state: null };
  }

  if (!Array.isArray(processes)) {
    return { findings: [], state: null };
  }

  const app = processes.find((processInfo) => processInfo?.name === PROD_PROCESS_NAME);
  if (!app) {
    return {
      findings: [publicFinding('prod-pm2-missing')],
      state: null,
    };
  }

  const now = options.now ?? Date.now();
  const threshold = options.threshold ?? 10;
  const health = evaluatePm2Health(app, {
    now,
    previousState: options.previousState ?? null,
    stableWindowMs: options.stableWindowMs,
    threshold,
  });
  const state = pm2ProcessState(app, now);

  if (!health.unhealthy) {
    return { findings: [], state };
  }

  return {
    findings: [publicFinding('prod-pm2-restarts', { count: health.restartDelta })],
    state,
  };
}

export function prodAccessLogFindings(lines, options = {}) {
  const failures = recentServerErrorLines(lines, options);
  return failures.length < (options.threshold ?? 5) ? [] : [
    publicFinding('prod-nginx-5xx', { count: failures.length }),
  ];
}

export function prodRuntimeLogFindings(log, patterns = defaultRuntimeLogPatterns) {
  return log && hasRuntimeLogPattern(log, patterns) ? [publicFinding('prod-runtime-errors')] : [];
}
