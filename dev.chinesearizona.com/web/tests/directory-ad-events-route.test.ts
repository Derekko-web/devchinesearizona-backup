import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const headers = {
  'content-type': 'application/json',
  host: 'chinesearizona.com',
  origin: 'https://chinesearizona.com',
  'user-agent': 'Mozilla/5.0',
  'sec-fetch-site': 'same-origin',
};
const input = {
  businessId: 'b', campaignId: 'c', eventType: 'click', pagePath: '/business', sessionId: 's',
};

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('DIRECTORY_CLICK_ADS', 'enabled');
  vi.resetModules();
  vi.clearAllMocks();
});

describe('directory ad events route', () => {
  it('identifies the visitor by the address our proxies forwarded, not one the client sent', async () => {
    const checkRateLimit = vi.fn(() => true);
    const recordDirectoryAdEvent = vi.fn().mockResolvedValue({
      billed: true, recorded: true,
      campaign: { ownerProfileId: 'private-owner', stripePaymentIntentId: 'pi_private', remainingBudgetCents: 900 },
    });

    vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit }));
    vi.doMock('@/lib/directory-ads', () => ({ recordDirectoryAdEvent }));

    const { POST } = await import('@/app/api/directory/ads/events/route');
    // Traefik sets the real remote address, then nginx appends Traefik's own
    // loopback address, so the visitor is the rightmost non-internal entry.
    const response = await POST(
      new NextRequest('http://127.0.0.1:3001/api/directory/ads/events', {
        body: JSON.stringify({
          businessId: 'business-1',
          campaignId: 'campaign-1',
          eventType: 'click',
          pagePath: '/en/directory',
          sessionId: 'session-a',
        }),
        headers: {
          ...headers,
          'x-forwarded-for': '198.51.100.20, 203.0.113.7, 127.0.0.1',
        },
        method: 'POST',
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ billed: true, recorded: true });
    expect(recordDirectoryAdEvent).toHaveBeenCalledWith(
      expect.objectContaining({ visitorAddress: '203.0.113.7' })
    );
    expect(checkRateLimit).toHaveBeenCalledWith('directory-ad-events:203.0.113.7', 180, 60_000);
  });

  it('drops automated, opted-out, unrelated and test requests before rate limiting or charging', async () => {
    const recordDirectoryAdEvent = vi.fn();
    const checkRateLimit = vi.fn(() => true);
    vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit }));
    vi.doMock('@/lib/directory-ads', () => ({ recordDirectoryAdEvent }));
    const { POST } = await import('@/app/api/directory/ads/events/route');
    async function ignore(patch: Record<string, string>, query = '') {
      const req = new NextRequest('https://chinesearizona.com/api/directory/ads/events' + query, {
        method: 'POST', headers: { ...headers, ...patch }, body: JSON.stringify(input),
      });
      const response = await POST(req);
      await expect(response.json()).resolves.toEqual({ recorded: false, billed: false });
      expect(req.bodyUsed).toBe(false);
    }
    for (const patch of [
      { 'user-agent': 'directorybot' }, { 'user-agent': '' }, { 'user-agent': 'HeadlessChrome' },
      { 'x-directory-test': 'true' }, { dnt: '1' }, { 'sec-gpc': '1' },
      { 'sec-purpose': 'prefetch' }, { purpose: 'prerender' }, { 'sec-fetch-site': 'cross-site' },
      { host: 'dev.chinesearizona.com' }, { origin: 'https://other.example' },
    ] as Record<string, string>[]) await ignore(patch);
    await ignore({}, '?directory_test=1');
    await ignore({}, '?utm_source=partner&utm_source=test');
    for (const [variable, value] of [
      ['DIRECTORY_METRICS', 'off'], ['PLAYWRIGHT_E2E', '1'], ['DIRECTORY_USE_FIXTURES', '1'],
      ['DIRECTORY_SOURCE', 'snapshot'], ['NODE_ENV', 'development'], ['DIRECTORY_CLICK_ADS', 'disabled'],
    ]) {
      const before = process.env[variable];
      vi.stubEnv(variable, value);
      await ignore({});
      vi.stubEnv(variable, before);
    }
    expect(recordDirectoryAdEvent).not.toHaveBeenCalled();
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it('bounds JSON input before the ledger call', async () => {
    const recordDirectoryAdEvent = vi.fn();
    vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
    vi.doMock('@/lib/directory-ads', () => ({ recordDirectoryAdEvent }));
    const { POST } = await import('@/app/api/directory/ads/events/route');
    for (const body of ['{', JSON.stringify({ ...input, padding: 'x'.repeat(1024) })]) {
      const request = new NextRequest('https://chinesearizona.com/api/directory/ads/events', { method: 'POST', headers, body });
      expect((await POST(request)).status).toBe(400);
    }
    expect(recordDirectoryAdEvent).not.toHaveBeenCalled();
  });

  it('rejects private search text and unsupported event names before recording', async () => {
    const recordDirectoryAdEvent = vi.fn();
    vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
    vi.doMock('@/lib/directory-ads', () => ({ recordDirectoryAdEvent }));
    const { POST } = await import('@/app/api/directory/ads/events/route');
    for (const fields of [{ pagePath: '/business?q=private' }, { sessionId: 'private@address.test' }, { eventType: 'sale' }]) {
      const response = await POST(new NextRequest('http://127.0.0.1:3001/api/directory/ads/events', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...input, ...fields }),
      }));
      expect(response.status).toBe(400);
    }
    expect(recordDirectoryAdEvent).not.toHaveBeenCalled();
  });
});
