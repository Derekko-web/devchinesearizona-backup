import { browserMetricContext } from '@/lib/directory-metrics.client';

export type DirectoryAdTarget = { businessId: string; campaignId: string; pagePath: string };

const sessionKey = 'directory-ad-session-id';

export function trackDirectoryAdEvent(
  target: DirectoryAdTarget,
  eventType: 'click' | 'impression',
  trusted = false
) {
  // Mirror first-party analytics consent and test exclusions before
  // generating an identifier, including when a tab changes after mount.
  if (typeof window === 'undefined' || !browserMetricContext() || (eventType === 'click' && !trusted)) return;
  const { businessId, campaignId, pagePath } = target;
  if (!/^\/[a-z0-9/-]{1,240}$/i.test(pagePath)) return;
  const seenKey = 'directory-ad:' + eventType + ':' + campaignId + ':' + pagePath;
  try {
    const storage = window.sessionStorage;
    if (storage.getItem(seenKey) === '1') return;
    let sessionId = storage.getItem(sessionKey);
    if (!sessionId) {
      sessionId = window.crypto.randomUUID();
      storage.setItem(sessionKey, sessionId);
    }
    // Prefer an uncounted event to recording a repeated charge.
    storage.setItem(seenKey, '1');
    void fetch('/api/directory/ads/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      credentials: 'omit',
      mode: 'same-origin',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      body: JSON.stringify({ businessId, campaignId, eventType, pagePath, sessionId }),
    }).catch(() => undefined);
  } catch {
    // Storage and browser tracking can be unavailable. Links still work.
  }
}
