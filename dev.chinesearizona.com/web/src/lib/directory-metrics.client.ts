import {
  isMetricTags, linkActions, metricSurface, readMetricTags, untagged,
  type BrowserMetric, type MetricContext, type MetricTags,
} from '@/lib/directory-metrics';

// No cookie or browser ID. Only the two approved labels survive navigation,
// for up to 30 minutes in this tab. Private browsing can block sessionStorage.
const storageKey = 'directory-attribution';
type Attribution = MetricTags & { expires: number };
let active: Attribution | undefined;
let testTab = false;

function previousTags(): Attribution | undefined {
  if (active && active.expires > Date.now()) return active;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null') as Attribution | null;
    if (saved && isMetricTags(saved) && Number.isFinite(saved.expires) && saved.expires > Date.now()) return saved;
  } catch { /* Storage is optional. */ }
}

function trackingAllowed() {
  if (process.env.NODE_ENV !== 'production' ||
      !['chinesearizona.com', 'www.chinesearizona.com'].includes(window.location.hostname) ||
      /^\/(?:zh\/|en\/)?(?:admin|auth|dashboard|profile|shop|advertise)(?:\/|$)/.test(window.location.pathname) ||
      navigator.webdriver || navigator.doNotTrack === '1' ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false;

  const params = new URLSearchParams(window.location.search);
  const explicitTest = params.getAll('directory_test').includes('1') || params.getAll('utm_source').includes('test');
  if (explicitTest) {
    testTab = true;
    active = undefined;
  }
  try {
    if (explicitTest) window.sessionStorage.setItem(storageKey, 'test');
    else if (window.sessionStorage.getItem(storageKey) === 'test') testTab = true;
  } catch { /* In-memory opt-out still applies. */ }
  return !testTab;
}

export function browserMetricContext(): MetricContext | undefined {
  if (!trackingAllowed()) return;
  const { pathname } = window.location;
  const current = previousTags() ?? untagged;
  return {
    locale: /^\/zh(?:\/|$)/.test(pathname) ? 'zh' : 'en', surface: metricSurface(pathname),
    source: current.source, campaign: current.campaign,
  };
}

// sendBeacon cannot suppress the same-origin Referer, which can contain a
// search. Keepalive survives navigation without sending the URL or cookies.
async function post(endpoint: string, body: object) {
  try {
    await fetch(endpoint, {
      method: 'POST', keepalive: true, credentials: 'omit', mode: 'same-origin',
      referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
  } catch { /* The link must work when telemetry is unavailable. */ }
}

export function trackBrowserMetric(type: BrowserMetric) {
  const context = browserMetricContext();
  if (context) void post('/api/analytics', { type, ...context });
}

export function captureTaggedLanding() {
  if (!trackingAllowed()) return;
  const tags = readMetricTags(new URLSearchParams(window.location.search));
  if (!tags) return;
  const previous = previousTags();
  if (previous && tags.source === previous.source && tags.campaign === previous.campaign) return;
  active = { ...tags, expires: Date.now() + 30 * 60_000 };
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(active));
  } catch { /* In this case tags still work for client-side navigation. */ }
  if (tags.source !== 'untagged') trackBrowserMetric('tagged_landing');
}

export function trackDirectoryActivation(event: MouseEvent) {
  if (!event.isTrusted || (event.type === 'click' ? event.button !== 0 : event.button !== 1)) return;
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a');
  if (!link) return;
  const type = linkActions.find((value) => value === link.dataset.directoryEvent);
  if (type) {
    trackBrowserMetric(type);
    return;
  }
  const action = link.dataset.contactAction;
  if (!action || !['call', 'website', 'directions'].includes(action)) return;
  const businessSlug = link.closest('[data-contact-business]')?.getAttribute('data-contact-business');
  const context = browserMetricContext();
  if (context && businessSlug) {
    void post('/api/directory/contact-clicks', { businessSlug, action, ...context });
  }
}
