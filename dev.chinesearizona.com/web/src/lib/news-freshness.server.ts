import { getCurrentArticlesAsync } from '@/lib/content';
import { isNewsFresh } from '@/lib/news-freshness';
import { hasLiveNewsData, type SiteProfile } from '@/lib/site-config';

// Whether a site's newest story is recent enough to link News from the header
// and phone menu (issue #546). The layout calls this on every request, so
// the answer is kept for a few minutes per site.
const CACHE_MS = 10 * 60 * 1000;
const freshnessBySite = new Map<string, { checkedAt: number; fresh: boolean }>();

export async function isSiteNewsFresh(site: SiteProfile, now: number = Date.now()): Promise<boolean> {
  if (!hasLiveNewsData(site)) {
    return false;
  }

  const cached = freshnessBySite.get(site.key);
  if (cached && now - cached.checkedAt < CACHE_MS) {
    return cached.fresh;
  }

  let fresh = false;
  try {
    const articles = await getCurrentArticlesAsync(1, site);
    fresh = isNewsFresh(articles.map((article) => article.publishedAt), now);
  } catch {
    fresh = false;
  }

  freshnessBySite.set(site.key, { checkedAt: now, fresh });
  return fresh;
}

export function clearSiteNewsFreshnessCache(): void {
  freshnessBySite.clear();
}
