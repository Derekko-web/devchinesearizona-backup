import 'server-only';

import { getDataServiceClient } from '@/lib/directory-database';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { isMetricRow, type MetricAction, type MetricContext, type MetricRow } from '@/lib/directory-metrics';

const automation = /bot|crawler|spider|headless|puppeteer|playwright|lighthouse|pagespeed|monitoring|uptimerobot|pingdom|curl\/|wget\/|python-requests|postmanruntime|node-fetch/i;

export function directoryMetricsEnabled() {
  return process.env.NODE_ENV === 'production' && process.env.DIRECTORY_METRICS !== 'off' &&
    process.env.PLAYWRIGHT_E2E !== '1' && process.env.DIRECTORY_USE_FIXTURES !== '1' && !isReadOnlyDirectory();
}

// Only count human browser requests on the public Arizona domain. Dev, preview,
// forged cross-site forms and synthetic monitoring cannot shift owner totals.
export function acceptsDirectoryMetrics(request: Request): boolean {
  if (!directoryMetricsEnabled()) return false;
  const h = request.headers;
  const params = new URL(request.url).searchParams;
  if (params.getAll('directory_test').includes('1') || params.getAll('utm_source').includes('test')) return false;
  const origin = h.get('origin');
  const host = (h.get('host') ?? new URL(request.url).host).toLowerCase();
  const forwarded = h.get('x-forwarded-host')?.split(',')[0].trim().toLowerCase();
  const ua = h.get('user-agent');
  return (host === 'chinesearizona.com' || host === 'www.chinesearizona.com') &&
    (!forwarded || forwarded === host) && origin === 'https://' + host &&
    (!h.has('sec-fetch-site') || h.get('sec-fetch-site') === 'same-origin') &&
    Boolean(ua && !automation.test(ua)) && !h.has('x-directory-test') &&
    h.get('dnt') !== '1' && h.get('sec-gpc') !== '1' &&
    !/prefetch|prerender/i.test([h.get('purpose'), h.get('sec-purpose')].join(' '));
}

// All telemetry endpoints share this narrow body limit. Bound streamed
// bodies too, even if a proxy omits Content-Length.
export async function readMetricBody(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
      Number(request.headers.get('content-length')) > 1024 || !request.body) return null;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let json = '';
    let remaining = 1024;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      remaining -= value.length;
      if (remaining < 0) {
        await reader.cancel();
        return null;
      }
      json += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(json + decoder.decode());
    return body && !Array.isArray(body) && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

// Metrics can fail independently. Never turn an accepted inquiry, claim,
// report or deduplicated contact action into a retry prompt.
export async function recordDirectoryMetric(request: Request, action: MetricAction, context: MetricContext) {
  try {
    if (!acceptsDirectoryMetrics(request)) return false;
    const client = getDataServiceClient();
    if (!client) return false;
    const { error } = await client.rpc('record_directory_metric', {
      p_action: action, p_locale: context.locale, p_surface: context.surface,
      p_source: context.source, p_campaign: context.campaign,
    }).abortSignal(AbortSignal.timeout(1200));
    return !error;
  } catch {
    return false;
  }
}

export async function getDirectoryMetricReport(): Promise<MetricRow[] | null> {
  try {
    if (!directoryMetricsEnabled()) return null;
    const client = getDataServiceClient();
    if (!client) return null;
    const { data, error } = await client.rpc('directory_metric_report').abortSignal(AbortSignal.timeout(2500));
    return !error && Array.isArray(data) && data.every(isMetricRow) ? data : null;
  } catch {
    return null;
  }
}
