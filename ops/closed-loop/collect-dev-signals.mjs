#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { independentAccessSample, recentServerErrorLines } from './access-log-health.mjs';
import { recentCronAnomalyLines } from './cron-log-health.mjs';
import { publicFinding, syncFindingIssue, validRepository } from './issue-sync.mjs';
import { evaluatePm2Health, pm2ProcessState } from './pm2-health.mjs';
import {
  PROD_PROCESS_NAME, prodAccessLogFindings, prodPm2Findings, prodRuntimeLogFindings,
  prodScope, prodSettings, prodSmokeRoutes, smokeFindings,
} from './prod-signals.mjs';
import { checkRoute, checkRouteWithRetry, routeCheckSettings } from './route-check.mjs';
import { defaultRuntimeLogPatterns, hasRuntimeLogPattern, readRuntimeLogAppend } from './runtime-log.mjs';
import { arizonaRadarStorePath } from './runtime-paths.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const env = process.env;
const labels = {
  'agent-ready': '7057ff', ci: '0e8a16', cron: 'fbca04',
  'loop/dev': '5319e7', 'loop/prod': 'b60205', runtime: 'd73a4a',
};

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    const separator = trimmed.indexOf('=');
    if (trimmed.startsWith('#') || separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    if (!env[key]) env[key] = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
  }
}

function configuration() {
  loadEnvFile(env.CLOSED_LOOP_ENV || resolve(here, '.env'));
  const production = prodScope();
  if (env.CLOSED_LOOP_DRY_RUN !== undefined && !['0', '1'].includes(env.CLOSED_LOOP_DRY_RUN)) {
    throw new Error('Invalid dry run selection.');
  }
  const independent = env.CLOSED_LOOP_ARIZONA_RUNTIME === 'independent';
  if (env.CLOSED_LOOP_ARIZONA_RUNTIME !== undefined && (!independent || !production.privateChecks)) {
    throw new Error('Unsupported monitor scope.');
  }
  const repository = env.CLOSED_LOOP_GITHUB_REPOSITORY || env.GITHUB_REPOSITORY || 'Derekko-web/devchinesearizona-backup';
  if (!validRepository(repository)) throw new Error('Invalid destination.');
  const root = env.CLOSED_LOOP_REPO_ROOT || resolve(here, '../..');
  const appRoot = env.CLOSED_LOOP_APP_ROOT || resolve(root, 'dev.chinesearizona.com/web');
  const baseUrl = (env.CLOSED_LOOP_BASE_URL || 'https://dev.chinesearizona.com').replace(/\/+$/, '');
  const devLog = env.CLOSED_LOOP_ACCESS_LOG || '/var/www/dev.chinesearizona.com/logs/access.log';
  const prod = prodSettings(env, { appRoot });
  return { independent, repository, production, root, appRoot, baseUrl, devLog, prod };
}

async function smoke(base, key, expectedMode) {
  const routes = expectedMode ? [...prodSmokeRoutes, '/business', '/zh/business'] : prodSmokeRoutes;
  const { attempts, retryDelayMs, timeoutMs } = routeCheckSettings(env);
  if (expectedMode && (attempts > 5 || retryDelayMs > 30_000 || timeoutMs > 60_000)) {
    throw new Error('Invalid probe limits.');
  }
  const results = await Promise.all(routes.map((path) => checkRouteWithRetry(path, base, {
    attempts, retryDelayMs,
    check: (route, origin) => checkRoute(route, origin, { timeoutMs, expectedMode }),
  })));
  return smokeFindings(results, key);
}

function positiveInteger(value, fallback, max) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(number) || number <= 0 || number > max) throw new Error('Invalid log settings.');
  return number;
}

// Independent Arizona runs on its own two releases. Collect and synchronize only
// these four signals, leaving every other issue and every private cursor alone.
async function independentSignals({ baseUrl, devLog, prod }) {
  const sampleSize = positiveInteger(env.CLOSED_LOOP_ACCESS_LOG_SAMPLE, 5000, 50_000);
  const threshold = positiveInteger(env.CLOSED_LOOP_5XX_THRESHOLD, 5, sampleSize);
  const windowMinutes = positiveInteger(env.CLOSED_LOOP_5XX_WINDOW_MINUTES, 60, 10_080);
  const sites = [
    { base: baseUrl, path: devLog, mode: 'snapshot', smoke: 'smoke', access: 'nginx-5xx' },
    { base: prod.baseUrl, path: prod.accessLog, mode: 'local', smoke: 'prod-smoke', access: 'prod-nginx-5xx' },
  ];
  for (const { base } of sites) {
    if (new URL(base).origin !== base || !base.startsWith('https://')) throw new Error('Invalid origin.');
  }
  const samples = {};
  const findings = await Promise.all(sites.map(async (site) => {
    const issues = await smoke(site.base, site.smoke, site.mode);
    const sample = independentAccessSample(site.path, {
      healthy: !issues.length, intakeOnly: site.mode === 'local', sampleSize, windowMinutes,
    });
    samples[site.access] = sample;
    if (sample.unavailable || sample.count >= threshold) issues.push(publicFinding(site.access, sample));
    return issues;
  }));
  return { keys: sites.flatMap(({ smoke, access }) => [smoke, access]), findings: findings.flat(), samples };
}

function run(root, command, args) {
  try {
    return execFileSync(command, args, {
      cwd: root, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return '';
  }
}

function tail(root, path, lines) {
  return existsSync(path) ? run(root, 'tail', ['-n', String(lines), '--', path]) : '';
}

function pm2Findings({ root, appRoot, prod }, production) {
  const name = production ? PROD_PROCESS_NAME : 'dev-chinesearizona';
  const file = production ? prod.pm2StateFile :
    env.CLOSED_LOOP_PM2_STATE_FILE || resolve(appRoot, 'logs/closed-loop-pm2-state.json');
  let history;
  try {
    history = JSON.parse(readFileSync(file, 'utf8')) ?? {};
  } catch {
    history = {};
  }
  const options = {
    previousState: history[name] ?? null,
    stableWindowMs: Number(env.CLOSED_LOOP_PM2_STABLE_WINDOW_MS || 30 * 60 * 1000),
    threshold: Number(env.CLOSED_LOOP_PM2_RESTART_THRESHOLD || 10),
  };
  const raw = run(root, 'pm2', ['jlist']);
  const { state, findings } = production ? prodPm2Findings(raw, options) : devPm2Findings(raw, name, options);
  if (state) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify({ ...history, [name]: state }, null, 2) + '\n');
    } catch {
      process.stderr.write('PM2 checkpoint unavailable.\n');
    }
  }
  return findings;
}

function devPm2Findings(raw, name, options) {
  let processes;
  try {
    processes = JSON.parse(raw);
  } catch {
    return { findings: [publicFinding('pm2-unreadable')] };
  }
  if (!Array.isArray(processes)) return { findings: [publicFinding('pm2-unreadable')] };
  const app = processes.find((item) => item?.name === name);
  if (!app) return { findings: [publicFinding('pm2-missing')] };
  const health = evaluatePm2Health(app, options);
  return {
    findings: health.unhealthy ? [publicFinding('pm2-restarts', { count: health.restartDelta })] : [],
    state: pm2ProcessState(app),
  };
}

function privateSignals(config, production) {
  const { root, appRoot, devLog, prod } = config;
  const issues = pm2Findings(config, production);
  const threshold = Number(env.CLOSED_LOOP_5XX_THRESHOLD || 5);
  const windowMinutes = Number(env.CLOSED_LOOP_5XX_WINDOW_MINUTES || 60);
  const lines = tail(root, production ? prod.accessLog : devLog, Number(env.CLOSED_LOOP_ACCESS_LOG_SAMPLE || 5000))
    .split(/\r?\n/).filter(Boolean);
  if (production) {
    issues.push(...prodAccessLogFindings(lines, { threshold, windowMinutes }));
    try {
      issues.push(...prodRuntimeLogFindings(readRuntimeLogAppend(prod.pm2ErrorLog, prod.runtimeLogStateFile)));
    } catch {
      process.stderr.write('Production runtime checkpoint unavailable.\n');
    }
  } else {
    const errors = recentServerErrorLines(lines, { windowMinutes });
    if (errors.length >= threshold) issues.push(publicFinding('nginx-5xx', { count: errors.length }));
    const log = env.CLOSED_LOOP_PM2_ERROR_LOG || (config.production.privateChecks
      ? '/home/derek/.pm2/logs/dev-chinesearizona-error.log'
      : resolve(env.PM2_HOME || resolve(homedir(), '.pm2'), 'logs/dev-chinesearizona-error.log'));
    const cursor = env.CLOSED_LOOP_PM2_ERROR_LOG_STATE_FILE || resolve(appRoot, 'logs/closed-loop-runtime-log-state.json');
    if (hasRuntimeLogPattern(readRuntimeLogAppend(log, cursor), defaultRuntimeLogPatterns)) {
      issues.push(publicFinding('runtime-errors'));
    }
  }
  return issues;
}

function jobSignals({ root, appRoot }) {
  const issues = [];
  const recentHours = Number(env.CLOSED_LOOP_CRON_RECENT_HOURS || 48);
  const radar = env.CLOSED_LOOP_RADAR_LOG || resolve(appRoot, 'logs/arizona-radar-cron.log');
  const articles = env.CLOSED_LOOP_ARTICLE_LOG || resolve(appRoot, 'data/article-ingest-staging/cron-sync.log');
  for (const [key, path, limit] of [['cron-arizona-radar', radar, 200], ['cron-sunbird', articles, 160]]) {
    const anomalies = recentCronAnomalyLines(tail(root, path, limit), { recentHours });
    if (anomalies.length) issues.push(publicFinding(key, { count: anomalies.length }));
  }
  const manifests = [
    ['stale-sunbird-sync', resolve(appRoot, 'data/article-ingest-staging/sync-manifest.json'), env.CLOSED_LOOP_ARTICLE_STALE_HOURS],
    ['stale-radar-store', arizonaRadarStorePath(), env.CLOSED_LOOP_RADAR_STALE_HOURS],
  ];
  for (const [key, path, hours] of manifests) {
    if (!existsSync(path) || Date.now() - statSync(path).mtimeMs > Number(hours || 192) * 3_600_000) {
      issues.push(publicFinding(key));
    }
  }
  return issues;
}

async function standardSignals(config) {
  const keys = [
    'cron-arizona-radar', 'cron-sunbird', 'nginx-5xx', 'pm2-missing', 'pm2-restarts', 'pm2-unreadable',
    'runtime-errors', 'smoke', 'stale-radar-store', 'stale-sunbird-sync', ...config.production.keys,
  ];
  const findings = [
    ...await smoke(config.baseUrl, 'smoke'),
    ...privateSignals(config, false),
    ...jobSignals(config),
    ...await smoke(config.prod.baseUrl, 'prod-smoke'),
  ];
  if (config.production.privateChecks) findings.push(...privateSignals(config, true));
  return { keys, findings };
}

async function githubRequest(path, options = {}) {
  const token = env.CLOSED_LOOP_GITHUB_TOKEN || env.GH_TOKEN || env.GITHUB_TOKEN;
  const response = await fetch('https://api.github.com' + path, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
    headers: {
      accept: 'application/vnd.github+json',
      authorization: 'Bearer ' + token,
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!response.ok) {
    if (response.status === 422 && path.endsWith('/labels')) {
      const data = await response.json();
      if (data.errors?.some((entry) => entry.code === 'already_exists')) return;
    }
    throw new Error('Issue synchronization failed.');
  }
  return response.status === 204 ? null : response.json();
}

async function collect() {
  const config = configuration();
  const { keys, findings, samples } = config.independent ? await independentSignals(config) : await standardSignals(config);
  process.stdout.write(JSON.stringify({
    checkedAt: new Date().toISOString(),
    findings: findings.map(({ key, title, labels, count, modeMismatch }) => ({ key, title, labels, count, modeMismatch })),
    samples,
    ok: findings.length === 0,
  }, null, 2) + '\n');
  if (env.CLOSED_LOOP_DRY_RUN !== '1' && (env.CLOSED_LOOP_GITHUB_TOKEN || env.GH_TOKEN || env.GITHUB_TOKEN)) {
    for (const [name, color] of Object.entries(labels)) {
      if (config.independent && !findings.some((item) => item.labels.includes(name))) continue;
      try {
        await githubRequest('/repos/' + config.repository + '/labels', {
          method: 'POST',
          body: JSON.stringify({ name, color, description: 'Closed-loop ' + name + ' signal' }),
        });
      } catch {
        process.stderr.write('Could not ensure monitor labels.\n');
      }
    }
    const byKey = new Map(findings.map((item) => [item.key, item]));
    for (const key of keys) {
      await syncFindingIssue({
        finding: byKey.get(key), key, repository: config.repository, request: githubRequest,
      });
    }
  } else {
    process.stderr.write('Issue synchronization disabled or no token configured.\n');
  }
  if (env.CLOSED_LOOP_FAIL_ON_FINDINGS === '1' && findings.length) process.exitCode = 1;
}

try {
  await collect();
} catch {
  // Errors can include URLs, request bodies, process environments or API text.
  process.stderr.write('Monitor configuration, collection or synchronization failed.\n');
  process.exitCode = 1;
}
