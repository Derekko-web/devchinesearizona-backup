import type { Locale } from '@/lib/types';

// Closed vocabularies, also checked on the daily counters in PostgreSQL.
// In particular, neither a search term nor a user-supplied path is a dimension.
const sources = [
  'untagged', 'wechat', 'newsletter', 'community', 'facebook', 'instagram', 'xiaohongshu', 'line', 'qr',
  'partner', 'google', 'bing',
] as const;
const campaigns = [
  'none', 'directory', 'launch', 'newcomers', 'services', 'health', 'housing', 'education', 'dining', 'weekly',
  'claim', 'new-year',
] as const;
const surfaces = ['home', 'directory', 'category', 'listing', 'guides', 'community', 'claim', 'other'] as const;
export const linkActions = ['directory_click', 'guide_click', 'community_click', 'claim_click'] as const;
const searchActions = ['search_hits', 'search_empty', 'filter_hits', 'filter_empty'] as const;
const clientActions = [...linkActions, ...searchActions, 'tagged_landing'] as const;
const actions = [
  ...clientActions, 'call_tap', 'directions_tap', 'website_tap', 'inquiry_saved', 'claim_submission', 'report_submission',
] as const;

export type MetricTags = { source: (typeof sources)[number]; campaign: (typeof campaigns)[number] };
export type MetricContext = MetricTags & { surface: (typeof surfaces)[number]; locale: Locale };
export type MetricAction = (typeof actions)[number];
export type BrowserMetric = (typeof clientActions)[number];
export type SearchMetric = (typeof searchActions)[number];
export type MetricRow = MetricContext & { action: MetricAction; total: number };
export const untagged: MetricTags = { source: 'untagged', campaign: 'none' };

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export function isMetricTags(value: unknown): value is MetricTags {
  const tags = value as Partial<MetricTags> | null;
  return includes(sources, tags?.source) && includes(campaigns, tags?.campaign) &&
    (tags.source !== 'untagged' || tags.campaign === 'none');
}

// No tags means continue a short tab attribution. An unknown or repeated tag
// clears any previous campaign, so it cannot silently take credit for a visit.
export function readMetricTags(params: URLSearchParams): MetricTags | undefined {
  const source = params.getAll('utm_source');
  const campaign = params.getAll('utm_campaign');
  if (!source.length && !campaign.length) return;
  const tags = { source: source[0]?.toLowerCase(), campaign: campaign[0]?.toLowerCase() ?? 'none' };
  return source.length === 1 && campaign.length <= 1 && isMetricTags(tags) ? tags : untagged;
}

export function metricSurface(pathname: string): MetricContext['surface'] {
  const path = pathname.split(/[?#]/, 1)[0].replace(/^\/(zh|en)(?=\/|$)/, '').replace(/\/$/, '');
  if (!path) return 'home';
  if (path === '/business') return 'directory';
  if (/^\/business\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path)) return 'category';
  if (/^\/business\/[a-z0-9-]+$/.test(path)) return 'listing';
  if (path === '/add-business') return 'claim';
  if (/^\/(?:guides?|relocation-guide)(\/|$)/.test(path)) return 'guides';
  if (/^\/community(\/|$)/.test(path)) return 'community';
  return 'other';
}

export function isMetricContext(value: unknown): value is MetricContext {
  return isMetricTags(value) && 'surface' in value && includes(surfaces, value.surface) &&
    'locale' in value && (value.locale === 'en' || value.locale === 'zh');
}

export function isBrowserMetric(type: unknown, context: MetricContext): type is BrowserMetric {
  if (!includes(clientActions, type)) return false;
  if (type === 'tagged_landing') return context.source !== 'untagged';
  return !includes(searchActions, type) || context.surface === 'directory' || context.surface === 'home';
}

export function isMetricRow(value: unknown): value is MetricRow {
  return isMetricContext(value) && 'action' in value && includes(actions, value.action) &&
    'total' in value && typeof value.total === 'number' && Number.isSafeInteger(value.total) && value.total > 0;
}

export function searchMetric(page: number, hasQuery: boolean, hasFilters: boolean, results: number): SearchMetric | undefined {
  if (page !== 1 || (!hasQuery && !hasFilters)) return;
  if (hasQuery) return results ? 'search_hits' : 'search_empty';
  return results ? 'filter_hits' : 'filter_empty';
}
