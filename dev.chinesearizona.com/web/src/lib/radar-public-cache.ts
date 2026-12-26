import 'server-only';

import type { RadarArticle } from '@/lib/types';

const CACHE_MS = 10 * 60_000;
const RETRY_MS = 30_000;
const MAX_DETAILS = 128;

export class RadarUnavailableError extends Error {
  constructor() {
    super('Published news is temporarily unavailable.');
  }
}

type Entry = { expires: number; result: Promise<RadarArticle[]> };
type Cache = {
  project: string | undefined;
  pages: Map<string, Entry>;
  details: Map<string, Entry>;
  retryAfter: number;
};

// Shared across server bundles (metadata, layout and page) in the same process.
// Public lists contain both languages. Only Arizona uses the database.
function getCache(): Cache {
  const holder = globalThis as typeof globalThis & { __arizonaNews?: Cache };
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!holder.__arizonaNews || holder.__arizonaNews.project !== project) {
    holder.__arizonaNews = { project, pages: new Map(), details: new Map(), retryAfter: 0 };
  }
  return holder.__arizonaNews;
}

export function clearPublicRadarCache() {
  const cache = getCache();
  cache.details.clear();
  cache.pages.clear();
  cache.retryAfter = 0;
}

export async function cachedRadarQuery(
  kind: 'pages' | 'details',
  key: string,
  load: () => Promise<RadarArticle[]>
): Promise<RadarArticle[]> {
  const cache = getCache();
  const entries = cache[kind];
  const existing = entries.get(key);
  const now = Date.now();
  if (existing && existing.expires > now) {
    return existing.result;
  }
  if (now < cache.retryAfter) {
    throw new RadarUnavailableError();
  }

  // Keep the promise so even a burst of identical requests issues just one read.
  // A flood of unknown slugs cannot push the small, fixed set of feed pages out.
  const result = load().catch(() => {
    if (entries.get(key)?.result === result) {
      entries.delete(key);
      if (cache.retryAfter <= Date.now()) {
        console.warn('Published news query failed. Pausing retries for 30 seconds.');
        cache.retryAfter = Date.now() + RETRY_MS;
      }
    }
    throw new RadarUnavailableError();
  });
  entries.delete(key);
  entries.set(key, { expires: now + CACHE_MS, result });
  if (kind === 'details' && entries.size > MAX_DETAILS) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
  return result;
}
