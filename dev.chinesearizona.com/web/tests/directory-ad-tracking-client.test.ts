import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const target = { campaignId: 'mock-campaign', businessId: 'mock-business', pagePath: '/business' };

function browser() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
  const location = { hostname: 'chinesearizona.com', pathname: '/business', search: '?q=personal' };
  const randomUUID = vi.fn(() => 'local-session');
  const fetch = vi.fn().mockResolvedValue({});
  vi.stubGlobal('window', { location, sessionStorage: storage, crypto: { randomUUID } });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('fetch', fetch);
  return { values, storage, location, randomUUID, fetch };
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('optional ad delivery', () => {
  it('sends one impression and one trusted click without cookies or referring searches', async () => {
    const { fetch, randomUUID } = browser();
    const { trackDirectoryAdEvent: track } = await import('@/lib/directory-ad-tracking.client');
    track(target, 'click', false);
    track({ ...target, pagePath: '/business?q=personal' }, 'impression');
    expect(randomUUID).not.toHaveBeenCalled();
    for (let attempt = 0; attempt < 2; attempt++) {
      track(target, 'impression');
      track(target, 'click', true);
    }
    expect(randomUUID).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [index, type] of ['impression', 'click'].entries()) {
      expect(fetch.mock.calls[index][0]).toBe('/api/directory/ads/events');
      expect(fetch.mock.calls[index][1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'same-origin' });
      expect(JSON.parse(fetch.mock.calls[index][1].body)).toEqual({ ...target, sessionId: 'local-session', eventType: type });
    }
    expect(JSON.stringify(fetch.mock.calls)).not.toContain('personal');
  });

  it('never generates an ad identifier when tests, opt-outs or automation are in effect', async () => {
    const { fetch, location, randomUUID } = browser();
    const { trackDirectoryAdEvent: track } = await import('@/lib/directory-ad-tracking.client');
    for (const flags of [{ webdriver: true }, { globalPrivacyControl: true }, { doNotTrack: '1' }]) {
      vi.stubGlobal('navigator', flags);
      track(target, 'impression');
      track(target, 'click', true);
    }
    vi.stubGlobal('navigator', {});
    location.search = '?utm_source=partner&utm_source=test';
    track(target, 'click', true);
    location.search = '';
    track(target, 'impression');
    expect(randomUUID).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps navigation usable with private storage or network failure', async () => {
    const { storage, fetch } = browser();
    const { trackDirectoryAdEvent: track } = await import('@/lib/directory-ad-tracking.client');
    const getItem = vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('unavailable'); });
    expect(() => track(target, 'click', true)).not.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    getItem.mockRestore();
    fetch.mockRejectedValueOnce(new Error('offline'));
    track(target, 'click', true);
    track(target, 'click', true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
