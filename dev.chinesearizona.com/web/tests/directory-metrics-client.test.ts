import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function browser(search = '?utm_source=partner&utm_campaign=newcomers&q=Private%20search') {
  const storage = new Map<string, string>();
  const location = { search, hostname: 'chinesearizona.com', pathname: '/zh/business' };
  const sessionStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  };
  const fetch = vi.fn().mockResolvedValue({});
  vi.stubGlobal('window', { location, sessionStorage });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('fetch', fetch);
  return { storage, location, fetch, sessionStorage };
}

function tap(dataset: Record<string, string>, overrides: Partial<MouseEvent> = {}) {
  class FakeElement {
    dataset = dataset;
    closest(selector: string) {
      return selector === 'a' ? this : { getAttribute: () => 'nested-listing' };
    }
  }
  vi.stubGlobal('Element', FakeElement);
  return { isTrusted: true, type: 'click', button: 0, target: new FakeElement(), ...overrides } as MouseEvent;
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('first-party browser telemetry', () => {
  it('keeps last tagged arrival through navigation for 30 minutes with no search text, referrer, cookie or identifier', async () => {
    const { storage, location, fetch } = browser();
    const { captureTaggedLanding, trackBrowserMetric, trackDirectoryActivation } = await import('@/lib/directory-metrics.client');
    captureTaggedLanding();
    captureTaggedLanding();
    trackBrowserMetric('search_empty');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.stringify([...storage])).not.toContain('Private');
    expect(JSON.stringify(fetch.mock.calls)).not.toContain('Private');
    expect(fetch).toHaveBeenLastCalledWith('/api/analytics', expect.objectContaining({
      keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'same-origin',
    }));
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      type: 'search_empty', locale: 'zh', surface: 'directory', source: 'partner', campaign: 'newcomers',
    });
    location.pathname = '/business/main-listing';
    location.search = '';
    trackDirectoryActivation(tap({ contactAction: 'directions' }, { type: 'auxclick', button: 1 }));
    expect(fetch.mock.calls[2][0]).toBe('/api/directory/contact-clicks');
    expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({
      businessSlug: 'nested-listing', action: 'directions', locale: 'en',
      surface: 'listing', source: 'partner', campaign: 'newcomers',
    });
    vi.advanceTimersByTime(30 * 60_000);
    trackDirectoryActivation(tap({ directoryEvent: 'directory_click' }));
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({
      type: 'directory_click', locale: 'en', surface: 'listing', source: 'untagged', campaign: 'none',
    });
  });

  it('ignores synthetic targets, context menus and untracked actions, surviving failed fetch and blocked storage', async () => {
    const { sessionStorage, fetch } = browser('?utm_source=qr');
    const { captureTaggedLanding, trackDirectoryActivation } = await import('@/lib/directory-metrics.client');
    sessionStorage.getItem = sessionStorage.setItem = () => { throw new Error('blocked'); };
    fetch.mockRejectedValue(new Error('offline'));
    expect(() => captureTaggedLanding()).not.toThrow();
    trackDirectoryActivation(tap({ contactAction: 'call' }, { isTrusted: false }));
    trackDirectoryActivation(tap({ contactAction: 'call' }, { type: 'auxclick', button: 2 }));
    trackDirectoryActivation(tap({ contactAction: 'menu' }));
    trackDirectoryActivation(tap({ directoryEvent: 'inquiry_saved' }));
    expect(fetch).toHaveBeenCalledTimes(1);
    trackDirectoryActivation(tap({ contactAction: 'call' }));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({ action: 'call', source: 'qr' });
  });

  it('clears stale attribution on invalid links and honors test tabs across navigations', async () => {
    const { location, fetch } = browser();
    const { captureTaggedLanding, trackBrowserMetric, browserMetricContext } = await import('@/lib/directory-metrics.client');
    captureTaggedLanding();
    location.search = '?utm_source=someone@example.test';
    captureTaggedLanding();
    expect(browserMetricContext()?.source).toBe('untagged');
    location.search = '?directory_test=1';
    captureTaggedLanding();
    location.search = '';
    trackBrowserMetric('search_hits');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('skips private, payment and account pages', async () => {
    const { location, fetch, storage } = browser();
    const { captureTaggedLanding, trackBrowserMetric } = await import('@/lib/directory-metrics.client');
    for (const path of ['/zh/admin/inbox', '/admin', '/auth/login', '/zh/profile/owner', '/shop', '/dashboard', '/advertise']) {
      location.pathname = path;
      captureTaggedLanding();
      trackBrowserMetric('directory_click');
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(storage.size).toBe(0);
  });

  it.each([{ webdriver: true }, { doNotTrack: '1' }, { globalPrivacyControl: true }])('respects %o', async (settings) => {
    const { fetch, storage } = browser();
    vi.stubGlobal('navigator', settings);
    const { captureTaggedLanding, trackBrowserMetric } = await import('@/lib/directory-metrics.client');
    captureTaggedLanding();
    trackBrowserMetric('search_hits');
    expect(fetch).not.toHaveBeenCalled();
    expect(storage.size).toBe(0);
  });
});
