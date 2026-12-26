import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.resetModules();
  vi.clearAllMocks();
});

function clickRequest(body: unknown, headers: Record<string, string> = {}) {
  const context = { surface: 'listing', locale: 'zh', source: 'partner', campaign: 'newcomers' };
  return new NextRequest('https://chinesearizona.com/api/directory/contact-clicks', {
    body: typeof body === 'string' ? body : JSON.stringify({ ...context, ...body as object }),
    headers: {
      'content-type': 'application/json',
      origin: 'https://chinesearizona.com',
      'user-agent': 'Mozilla/5.0',
      ...headers,
      'x-forwarded-for': '198.51.100.20, 203.0.113.7, 127.0.0.1',
    },
    method: 'POST',
  });
}

async function loadRoute(allowed = true) {
  const checkRateLimit = vi.fn(() => allowed);
  const recordBusinessContactClick = vi.fn().mockResolvedValue({ recorded: true });

  const rpc = vi.fn(() => ({ abortSignal: async () => ({ error: null }) }));
  vi.doMock('@/lib/directory-database', () => ({ getDataServiceClient: () => ({ rpc }) }));
  vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit }));
  vi.doMock('@/lib/business-leads', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/business-leads')>()),
    recordBusinessContactClick,
  }));

  const { POST } = await import('@/app/api/directory/contact-clicks/route');
  return { POST, checkRateLimit, recordBusinessContactClick, rpc };
}

describe('business contact clicks route', () => {
  it('records a click for the visitor address our proxies forwarded', async () => {
    const { POST, checkRateLimit, recordBusinessContactClick } = await loadRoute();

    const response = await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'call' }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ recorded: true });
    expect(checkRateLimit).toHaveBeenCalledWith('contact-clicks:203.0.113.7', 60, 60_000);
    expect(recordBusinessContactClick).toHaveBeenCalledWith({
      businessSlug: 'elite-az-realty-team',
      action: 'call',
      visitorAddress: '203.0.113.7',
    });
  });

  it('emits a campaign metric only for a new durable click, with no listing or visitor identifier', async () => {
    const { POST, recordBusinessContactClick, rpc } = await loadRoute();
    const tap = { businessSlug: 'elite-az-realty-team', action: 'call' };
    await POST(clickRequest(tap));
    recordBusinessContactClick.mockResolvedValueOnce({ recorded: false });
    await POST(clickRequest(tap));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('record_directory_metric', {
      p_action: 'call_tap', p_surface: 'listing', p_locale: 'zh', p_source: 'partner', p_campaign: 'newcomers',
    });
  });

  it.each([['user-agent', 'Googlebot'], ['x-directory-test', '1'], ['dnt', '1']])(
    'excludes synthetic traffic and opt-outs from the owner count %o', async (key, value) => {
      const { POST, recordBusinessContactClick, rpc } = await loadRoute();
      await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'website' }, { [key]: value }));
      expect(recordBusinessContactClick).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    }
  );

  it('accepts website and directions clicks', async () => {
    const { POST, recordBusinessContactClick } = await loadRoute();

    await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'website' }));
    await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'directions' }));

    expect(recordBusinessContactClick.mock.calls.map(([input]) => input.action)).toEqual(['website', 'directions']);
  });

  it('rejects unknown actions, bad slugs, and non-JSON bodies', async () => {
    const { POST, recordBusinessContactClick } = await loadRoute();

    expect((await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'email' }))).status).toBe(400);
    expect((await POST(clickRequest({ businessSlug: '../admin', action: 'call' }))).status).toBe(400);
    expect((await POST(clickRequest({ action: 'call' }))).status).toBe(400);
    expect((await POST(clickRequest('not json'))).status).toBe(400);
    expect(recordBusinessContactClick).not.toHaveBeenCalled();
  });

  it('returns 429 once a visitor clicks too fast', async () => {
    const { POST, recordBusinessContactClick } = await loadRoute(false);

    const response = await POST(clickRequest({ businessSlug: 'elite-az-realty-team', action: 'call' }));

    expect(response.status).toBe(429);
    expect(recordBusinessContactClick).not.toHaveBeenCalled();
  });
});
