// No string from a log, probe, environment or caller can become issue text.
// Use this vocabulary for local summaries and rebuild it again before publication.
const signals = new Map([
  ['smoke', ['public smoke check failed', 'Failed routes']],
  ['nginx-5xx', ['server error threshold reached', 'Unexpected server errors']],
  ['pm2-missing', ['application process is missing from PM2']],
  ['pm2-restarts', ['PM2 process is offline or restarting repeatedly', 'Restart delta']],
  ['runtime-errors', ['new runtime error pattern detected']],
  ['prod-smoke', ['public smoke check failed', 'Failed routes']],
  ['prod-nginx-5xx', ['server error threshold reached', 'Unexpected server errors']],
  ['prod-pm2-missing', ['application process is missing from PM2']],
  ['prod-pm2-restarts', ['PM2 process is offline or restarting repeatedly', 'Restart delta']],
  ['prod-runtime-errors', ['new runtime error pattern detected']],
  ['pm2-unreadable', ['PM2 process list could not be read']],
  ['cron-arizona-radar', ['Arizona Radar job anomalies detected', 'Anomalies']],
  ['cron-sunbird', ['Sunbird article job anomalies detected', 'Anomalies']],
  ['stale-radar-store', ['Arizona Radar data missing or stale']],
  ['stale-sunbird-sync', ['Sunbird synchronization missing or stale']],
]);

function countAllowed(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 100_000;
}

export function publicFinding(key, metrics = {}) {
  if (!signals.has(key)) throw new Error('Unknown signal category.');
  const production = key.startsWith('prod-');
  const source = production ? 'Production' : 'Development';
  const access = key.endsWith('nginx-5xx');
  const unavailable = access && metrics.unavailable === true;
  const [description, metric] = signals.get(key);
  const title = source + ' ' + (unavailable ? 'access log sample unavailable' : description);
  const lines = [title + '.'];
  const summary = {};
  if (unavailable) summary.unavailable = true;
  if ((key === 'smoke' || key === 'prod-smoke') && metrics.modeMismatch === true) {
    summary.modeMismatch = true;
    lines.push('Unexpected directory operating mode.');
  }
  if (metric && countAllowed(metrics.count)) {
    summary.count = metrics.count;
    lines.push(metric + ': ' + metrics.count);
  }
  if (access && countAllowed(metrics.held)) {
    summary.held = metrics.held;
    lines.push('Expected maintenance responses: ' + metrics.held);
  }
  const job = key.startsWith('cron-') || key.startsWith('stale-');
  return {
    key, title, source, body: lines.join('\n'), ...summary,
    labels: [production ? 'loop/prod' : 'loop/dev', 'agent-ready', job ? 'cron' : 'runtime'],
  };
}

// Search can return a partial match such as prod-smoke when looking up smoke.
export function issueMarker(key) {
  if (!signals.has(key)) throw new Error('Unknown signal category.');
  return 'closed-loop:dev:' + key;
}

function markerComment(key) {
  return '<!-- ' + issueMarker(key) + ' -->';
}

export function findIssueWithMarker(items, key) {
  const marker = markerComment(key);
  return (items ?? []).find((item) => typeof item?.body === 'string' && item.body.includes(marker)) ?? null;
}

export function validRepository(repository) {
  return typeof repository === 'string' && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(repository);
}

export async function syncFindingIssue({ finding, key, repository, request }) {
  if (!validRepository(repository) || (finding && finding.key !== key)) {
    throw new Error('Invalid signal destination or category.');
  }
  const query = new URLSearchParams({
    per_page: '100',
    q: 'repo:' + repository + ' is:issue is:open ' + issueMarker(key),
  });
  const result = await request('/search/issues?' + query.toString());
  const openIssue = findIssueWithMarker(result?.items, key);
  if (openIssue && (!Number.isSafeInteger(openIssue.number) || openIssue.number < 1)) {
    throw new Error('Invalid issue number.');
  }
  const issues = '/repos/' + repository + '/issues';
  if (!finding) {
    if (!openIssue) return 'none';
    await request(issues + '/' + openIssue.number, {
      body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
      method: 'PATCH',
    });
    return 'closed';
  }

  const safe = publicFinding(key, finding);
  const body = [markerComment(key), safe.body, '', '---', 'Source: ' + safe.source].join('\n');
  await request(openIssue ? issues + '/' + openIssue.number : issues, {
    body: JSON.stringify({ body, labels: safe.labels, title: safe.title }),
    method: openIssue ? 'PATCH' : 'POST',
  });
  return openIssue ? 'updated' : 'created';
}
