import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/analytics/route';
import { DirectoryMetricsPanel, searchViewTotal } from '@/components/admin/DirectoryMetricsPanel';
import { metricSurface, readMetricTags, searchMetric, untagged, type MetricRow } from '@/lib/directory-metrics';
import { getDirectoryMetricReport } from '@/lib/directory-metrics.server';

const { rpc, checkRateLimit } = vi.hoisted(() => ({ rpc: vi.fn(), checkRateLimit: vi.fn() }));
vi.mock('@/lib/directory-database', () => ({ getDataServiceClient: () => ({ rpc }) }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit }));

const context = { locale: 'zh', surface: 'directory', source: 'partner', campaign: 'newcomers' } as const;
const valid = { type: 'search_empty', ...context };
function request(body: unknown = valid, headers: Record<string, string> = {}) {
  return new NextRequest('https://chinesearizona.com/api/analytics', {
    method: 'POST',
    headers: {
      'content-type': 'application/json', origin: 'https://chinesearizona.com',
      'sec-fetch-site': 'same-origin', 'user-agent': 'Mozilla/5.0',
      'x-forwarded-for': '198.51.100.22, 203.0.113.8, 127.0.0.1', ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  checkRateLimit.mockReset().mockReturnValue(true);
  rpc.mockReset().mockReturnValue({ abortSignal: async () => ({ error: null }) });
});
afterEach(() => vi.unstubAllEnvs());

describe('first-party directory metrics', () => {
  it('stores only five bounded dimensions and never the referring search', async () => {
    const res = await POST(request(valid, { referer: 'https://chinesearizona.com/zh/business?q=private' }));
    expect(await res.json()).toEqual({ recorded: true });
    expect(checkRateLimit).toHaveBeenCalledWith('analytics:203.0.113.8', 60, 60_000);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('record_directory_metric', {
      p_action: 'search_empty', p_locale: 'zh', p_surface: 'directory', p_source: 'partner', p_campaign: 'newcomers',
    });
  });

  it('rejects free text, contact actions, privileged or unknown events and malformed bodies', async () => {
    for (const body of [
      null, [], 'bad json', { ...valid, q: 'sensitive' }, { ...valid, path: '/business?q=user' },
      { ...valid, entitySlug: 'private' }, { ...valid, campaign: 'personal-name' }, { ...valid, source: 'user@test' },
      { ...valid, type: 'constructor' }, { ...valid, type: 'call_tap' }, { ...valid, type: 'inquiry_saved' },
      { ...valid, type: 'claim_submission' }, { ...valid, type: 'report_submission' },
      { ...valid, locale: 'private' }, { ...valid, surface: 'listing' }, { ...valid, surface: '//example.org' },
      { ...valid, source: 'untagged' }, { ...valid, ...untagged, type: 'tagged_landing' },
      JSON.stringify(valid) + ' '.repeat(1025),
    ]) expect((await POST(request(body))).status).toBe(400);
    expect((await POST(request(valid, { 'content-type': 'text/plain' }))).status).toBe(400);
    expect((await POST(request(valid, { 'content-length': '50000' }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('filters bots, synthetic checks, opt-outs and other origins before rate limiting', async () => {
    for (const headers of [
      ['user-agent', 'bingbot'], ['user-agent', 'HeadlessChrome/123'], ['user-agent', ''],
      ['user-agent', 'curl/8'], ['user-agent', 'Playwright'], ['x-directory-test', '1'],
      ['sec-purpose', 'prefetch;prerender'], ['dnt', '1'], ['sec-gpc', '1'], ['sec-fetch-site', 'cross-site'],
      ['origin', 'https://attacker.test'], ['origin', 'null'], ['host', 'dev.chinesearizona.com'],
      ['x-forwarded-host', 'different-site.test'],
    ]) {
      const res = await POST(request(valid, { [headers[0]]: headers[1] }));
      expect(await res.json()).toEqual({ recorded: false });
    }
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ['PLAYWRIGHT_E2E', '1'], ['DIRECTORY_USE_FIXTURES', '1'], ['DIRECTORY_SOURCE', 'snapshot'],
    ['DIRECTORY_METRICS', 'off'], ['NODE_ENV', 'test'], ['NODE_ENV', 'development'],
  ])('skips writes and reporting for %s=%s', async (key, value) => {
    vi.stubEnv(key, value);
    expect(await (await POST(request())).json()).toEqual({ recorded: false });
    expect(await getDirectoryMetricReport()).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('honors the request budget and treats database errors as unavailable', async () => {
    checkRateLimit.mockReturnValueOnce(false);
    expect((await POST(request())).status).toBe(429);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockImplementation(() => { throw new Error('private diagnostics'); });
    expect(await (await POST(request())).json()).toEqual({ recorded: false });
    expect(await getDirectoryMetricReport()).toBeNull();
    rpc.mockReturnValue({ abortSignal: async () => ({ data: [{ action: 'private' }] }) });
    expect(await getDirectoryMetricReport()).toBeNull();
  });

  it('reports visible first pages, with queries and filter-only searches separated', () => {
    expect(searchMetric(1, true, true, 12)).toBe('search_hits');
    expect(searchMetric(1, true, false, 0)).toBe('search_empty');
    expect(searchMetric(1, false, true, 0)).toBe('filter_empty');
    expect(searchMetric(1, false, true, 1)).toBe('filter_hits');
    expect(searchMetric(1, false, false, 12)).toBeUndefined();
    expect(searchMetric(2, true, true, 31)).toBeUndefined();
    expect(metricSurface('/zh/business?q=醫生')).toBe('directory');
    expect(metricSurface('/business/chandler/medical?name=private')).toBe('category');
    expect(metricSurface('/zh/business/test-slug#bad')).toBe('listing');
    expect(metricSurface('/admin/inbox?email=test')).toBe('other');
  });

  it('allows named UTM sources and campaigns, rejects duplicates and drops arbitrary labels', () => {
    const tags = (query: string) => readMetricTags(new URLSearchParams(query));
    expect(tags('utm_source=PARTNER&utm_campaign=newcomers&q=private')).toEqual({ source: 'partner', campaign: 'newcomers' });
    expect(tags('utm_source=wechat')).toEqual({ source: 'wechat', campaign: 'none' });
    expect(tags('utm_source=qr&utm_source=partner')).toEqual(untagged);
    expect(tags('utm_source=test%40example.com')).toEqual(untagged);
    expect(tags('utm_source=wechat&utm_campaign=private')).toEqual(untagged);
    expect(tags('utm_campaign=launch')).toEqual(untagged);
    expect(tags('q=private')).toBeUndefined();
  });

  it('shows the empty-result rate by language and source, distinct from an outage', async () => {
    const data: MetricRow[] = [
      { ...context, action: 'search_empty', total: 1 }, { ...context, action: 'filter_hits', total: 3 },
      { ...context, action: 'inquiry_saved', total: 1 }, { ...context, action: 'call_tap', total: 2 },
    ];
    rpc.mockReturnValue({ abortSignal: async () => ({ data }) });
    const rows = await getDirectoryMetricReport();
    expect(rpc).toHaveBeenCalledWith('directory_metric_report');
    expect(searchViewTotal(rows)).toBe(4);
    const report = renderToStaticMarkup(<DirectoryMetricsPanel rows={rows} locale="en" />);
    expect(report).toContain('partner / newcomers');
    expect(report).toContain('25%');
    expect(report).toContain('Saved inquiries');
    expect(renderToStaticMarkup(<DirectoryMetricsPanel rows={[]} locale="zh" />)).toContain('尚未記錄');
    expect(renderToStaticMarkup(<DirectoryMetricsPanel rows={null} locale="en" />)).toContain('unavailable');
  });
});
