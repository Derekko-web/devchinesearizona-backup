import fs from 'node:fs';
import path from 'node:path';

import {
  austinLocalArticles,
  businesses,
  businessCategories,
  communityPosts,
  events,
  guides,
  localArticles,
  losAngelesLocalArticles,
  normalizeImportedArticle,
  profiles,
  reviews,
  sfBayLocalArticles,
} from '@/data/platform-data';
import type { ImportedArticle } from '@/data/platform-data';
import { t } from '@/lib/i18n';
import { RadarUnavailableError } from '@/lib/radar-public-cache';
import {
  getAnalyticsSummary,
  getBusinessClaims,
  getEntityReportCount,
  getModerationReports,
} from '@/lib/runtime-store';
import {
  getPublishedRadarArticlesAsArticlesAsync,
  radarArticleToArticle,
  getRadarArticleBySlugAsync,
} from '@/lib/radar';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import {
  getStaticDirectoryBusinessesForSite,
  isDefaultDirectorySite,
} from '@/lib/site-directory-data';
import type {
  Article,
  ArticleArchiveBucket,
  ArticleSeries,
  Business,
  BusinessCategory,
  CommunityPost,
  CommunityPostType,
  Event,
  Guide,
  Locale,
  Profile,
  Review,
  SourcePolicy,
  SortOption,
} from '@/lib/types';
import { compareMostPopularDirectoryBusinesses } from '@/lib/directory-highlights';
import { compareListingsByOwnerAndDetail, getDirectoryBusinesses, isPublicDirectoryBusiness } from '@/lib/directory';
import { matchesLanguageFilter } from '@/lib/listing-trust';

type BusinessFilters = {
  q?: string;
  city?: string;
  category?: string;
  verifiedOnly?: boolean;
  language?: string;
  newcomerFriendlyOnly?: boolean;
  sort?: SortOption;
};

export type ArticleArchiveSearchParams = {
  bucket?: string;
  series?: string;
  sourcePolicy?: string;
  year?: string;
  month?: string;
  page?: string;
};

export type ResolvedArticleArchiveFilters = {
  bucket: ArticleArchiveBucket;
  series?: ArticleSeries;
  sourcePolicy?: SourcePolicy;
  year?: number;
  month?: number;
  page: number;
};

const GENERATED_IMPORTED_ARTICLES_PATH = path.join(process.cwd(), 'src', 'data', 'generated-imported-articles.json');
const GENERATED_LOCAL_ARTICLES_PATH = path.join(process.cwd(), 'src', 'data', 'generated-local-articles.json');
const communityTrendingArticleSlugs = [
  'tsmc-corridor-watch-supplier-growth-and-neighborhood-pressure',
  'phoenix-route-watch-asia-connector-playbook',
  'trend-radar-what-phoenix-food-posts-keep-highlighting',
  'restaurant-opening-radar-east-valley-plaza-shifts',
] as const;

let importedArticlesCache:
  | {
      path: string;
      mtimeMs: number;
      articles: Article[];
    }
  | null = null;

let localArticlesCache:
  | {
      path: string;
      mtimeMs: number;
      articles: Article[];
    }
  | null = null;

function readGeneratedArticles(
  filePath: string,
  cache:
    | {
        path: string;
        mtimeMs: number;
        articles: Article[];
      }
    | null
): { cache: typeof cache; articles: Article[] | null } {
  try {
    const stats = fs.statSync(filePath);
    if (cache?.path === filePath && cache.mtimeMs === stats.mtimeMs) {
      return { cache, articles: cache.articles };
    }

    const payload = fs.readFileSync(filePath, 'utf-8');
    const articles = (JSON.parse(payload) as (ImportedArticle & { isPublished?: boolean })[])
      .filter((article) => article.isPublished === undefined || article.isPublished === true)
      .map(normalizeImportedArticle);

    return {
      cache: {
        path: filePath,
        mtimeMs: stats.mtimeMs,
        articles,
      },
      articles,
    };
  } catch {
    return { cache, articles: null };
  }
}

function resolveLocalArticlesPath(): string {
  return process.env.GENERATED_LOCAL_ARTICLES_PATH || GENERATED_LOCAL_ARTICLES_PATH;
}

function readLocalArticles(): Article[] {
  const filePath = resolveLocalArticlesPath();
  const result = readGeneratedArticles(filePath, localArticlesCache);
  localArticlesCache = result.cache;

  if (result.articles) {
    return result.articles;
  }

  if (localArticlesCache?.path === filePath) {
    return localArticlesCache.articles;
  }

  if (filePath !== GENERATED_LOCAL_ARTICLES_PATH) {
    const fallbackResult = readGeneratedArticles(GENERATED_LOCAL_ARTICLES_PATH, localArticlesCache);
    localArticlesCache = fallbackResult.cache;
    if (fallbackResult.articles) {
      return fallbackResult.articles;
    }
  }

  console.error(`Unable to load generated local articles from ${filePath}.`);
  return localArticles;
}

function readImportedArticles(): Article[] {
  const result = readGeneratedArticles(GENERATED_IMPORTED_ARTICLES_PATH, importedArticlesCache);
  importedArticlesCache = result.cache;
  if (result.articles) {
    return result.articles;
  }

  if (importedArticlesCache?.articles) {
    return importedArticlesCache.articles;
  }

  console.error('Unable to load generated imported articles.');
  return [];
}

function canUseDefaultArticleFallback(site: SiteProfile): boolean {
  return site.key === defaultSiteProfile.key && site.news.allowDefaultFallback;
}

function canUseDefaultArticleSources(site: SiteProfile): boolean {
  return canUseDefaultArticleFallback(site);
}

function getAllArticles(): Article[] {
  return [...readLocalArticles(), ...readImportedArticles()];
}

function getLocalArticlesForSite(site: SiteProfile = defaultSiteProfile): Article[] {
  return getLocalEditorialArticles(site).filter((article) => Date.parse(article.publishedAt) <= Date.now());
}

function getLocalEditorialArticles(site: SiteProfile): Article[] {
  if (site.key === 'austin') {
    return austinLocalArticles;
  }
  if (site.key === 'los-angeles') {
    return losAngelesLocalArticles;
  }
  if (site.key === 'sf-bay') {
    return sfBayLocalArticles;
  }
  return canUseDefaultArticleSources(site) ? readLocalArticles() : [];
}

function getImportedArticlesForSite(site: SiteProfile = defaultSiteProfile): Article[] {
  return canUseDefaultArticleSources(site) ? readImportedArticles() : [];
}

function sortArticlesNewestFirst(articles: Article[]): Article[] {
  return articles
    .slice()
    .sort(
      (left, right) =>
        new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime()
    );
}

function dedupeArticlesBySlug(articles: Article[]): Article[] {
  const seen = new Set<string>();

  return articles.filter((article) => {
    if (seen.has(article.slug)) {
      return false;
    }

    seen.add(article.slug);
    return true;
  });
}

function isArticleSeries(value: string): value is ArticleSeries {
  return (
    value === 'housing-watch' ||
    value === 'tsmc-corridor-watch' ||
    value === 'route-watch' ||
    value === 'restaurant-opening-radar' ||
    value === 'trend-radar' ||
    value === 'arizona-radar' ||
    value === 'local-radar' ||
    value === 'austin-radar' ||
    value === 'sf-bay-radar' ||
    value === 'community-wire'
  );
}

function isSourcePolicy(value: string): value is SourcePolicy {
  return (
    value === 'summary_link' ||
    value === 'signal_only' ||
    value === 'republish_with_permission'
  );
}

function parseArchiveNumber(
  value: string | undefined,
  options: {
    minimum: number;
    maximum?: number;
  }
): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  const integer = Math.floor(parsed);
  if (integer < options.minimum) {
    return undefined;
  }

  if (typeof options.maximum === 'number' && integer > options.maximum) {
    return undefined;
  }

  return integer;
}

function articlePublishedParts(article: Article) {
  const date = new Date(article.publishedAt);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
  };
}

function getArticlesForArchiveBucket(bucket: ArticleArchiveBucket): Article[] {
  return bucket === 'legacy'
    ? sortArticlesNewestFirst(readImportedArticles())
    : sortArticlesNewestFirst(readLocalArticles());
}

function normalize(value: string): string {
  return value.toLowerCase().trim();
}

function matchesSearch(business: Business, locale: Locale, q?: string): boolean {
  if (!q) {
    return true;
  }

  const haystack = [
    t(business.name, locale),
    t(business.shortDescription, locale),
    t(business.description, locale),
    business.city,
    business.region,
    ...business.searchAliases,
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(normalize(q));
}

export function getBusinessCategories(): BusinessCategory[] {
  return businessCategories;
}

function getContentBusinessesForSite(site: SiteProfile = defaultSiteProfile): Business[] {
  if (isDefaultDirectorySite(site)) {
    return businesses;
  }

  const staticBusinesses = getStaticDirectoryBusinessesForSite(site);
  if (staticBusinesses) {
    return staticBusinesses;
  }

  return site.directory.allowDefaultFallback ? businesses : [];
}

export function getBusinesses(
  locale: Locale,
  filters: BusinessFilters = {},
  site: SiteProfile = defaultSiteProfile
): Business[] {
  return filterBusinesses(getContentBusinessesForSite(site), locale, filters);
}

function filterBusinesses(
  sourceBusinesses: Business[],
  locale: Locale,
  filters: BusinessFilters = {}
): Business[] {
  const {
    q,
    city,
    category,
    verifiedOnly = false,
    language,
    newcomerFriendlyOnly = false,
    sort = 'featured',
  } = filters;

  const filtered = sourceBusinesses.filter((business) => {
    if (!matchesSearch(business, locale, q)) {
      return false;
    }

    if (city && normalize(business.city) !== normalize(city)) {
      return false;
    }

    if (category && business.categorySlug !== category) {
      return false;
    }

    if (verifiedOnly && !business.verified) {
      return false;
    }

    if (language && !matchesLanguageFilter(business.languages, language)) {
      return false;
    }

    if (newcomerFriendlyOnly && !business.newcomerFriendly) {
      return false;
    }

    return true;
  });

  return filtered.sort((left, right) => {
    if (sort === 'newest') {
      return new Date(right.lastUpdated).getTime() - new Date(left.lastUpdated).getTime();
    }

    const mostPopularDelta = compareMostPopularDirectoryBusinesses(left, right);
    if (mostPopularDelta !== 0) {
      return mostPopularDelta;
    }

    const featuredDelta = Number(right.featured) - Number(left.featured);
    if (featuredDelta !== 0) {
      return featuredDelta;
    }

    const sponsoredDelta = Number(right.sponsored) - Number(left.sponsored);
    if (sponsoredDelta !== 0) {
      return sponsoredDelta;
    }

    return compareListingsByOwnerAndDetail(left, right, locale);
  });
}

export function getBusinessesForSite(
  locale: Locale,
  site: SiteProfile = defaultSiteProfile,
  filters: BusinessFilters = {}
): Business[] {
  if (isDefaultDirectorySite(site)) {
    return getBusinesses(locale, filters);
  }

  if (!hasLiveDirectoryData(site)) {
    return [];
  }

  const staticBusinesses = getStaticDirectoryBusinessesForSite(site);
  if (staticBusinesses) {
    return filterBusinesses(staticBusinesses, locale, filters);
  }

  return site.directory.allowDefaultFallback ? getBusinesses(locale, filters) : [];
}

export function getFeaturedBusinesses(locale: Locale): Business[] {
  return getBusinesses(locale, { sort: 'featured' }).slice(0, 4);
}

export function getBusinessBySlug(
  slug: string,
  site: SiteProfile = defaultSiteProfile
): Business | undefined {
  return getContentBusinessesForSite(site).find((business) => business.slug === slug);
}

export function getBusinessReviews(slug: string): Review[] {
  // Sample authors belong only to the demo dashboard.
  return reviews.filter((review) => review.businessSlug === slug && getPublicProfileBySlug(review.authorSlug));
}

export function getCityCategoryLanding(city: string, category: string, locale: Locale) {
  const categoryRecord = businessCategories.find((item) => item.slug === category);
  if (!categoryRecord) {
    return null;
  }

  const listings = getBusinesses(locale, { city, category, sort: 'featured' });
  return {
    city,
    category: categoryRecord,
    listings,
  };
}

export function getGuides(): Guide[] {
  return guides.sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
}

export function getGuideBySlug(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

export function getArticles(limit?: number): Article[] {
  const sortedArticles = sortArticlesNewestFirst(getAllArticles());

  return typeof limit === 'number' ? sortedArticles.slice(0, limit) : sortedArticles;
}

export async function getArticlesAsync(
  limit?: number,
  site: SiteProfile = defaultSiteProfile
): Promise<Article[]> {
  const sortedArticles = dedupeArticlesBySlug(
    sortArticlesNewestFirst([
      ...getLocalArticlesForSite(site),
      ...getImportedArticlesForSite(site),
      ...(await getPublishedRadarArticlesAsArticlesAsync(limit, { site })),
    ])
  );

  return typeof limit === 'number' ? sortedArticles.slice(0, limit) : sortedArticles;
}

export function getCurrentArticles(limit?: number): Article[] {
  const articles = getArticlesForArchiveBucket('current');
  return typeof limit === 'number' ? articles.slice(0, limit) : articles;
}

export function getCurrentArticlesForSite(
  site: SiteProfile = defaultSiteProfile,
  limit?: number
): Article[] {
  const articles = sortArticlesNewestFirst(getLocalArticlesForSite(site));
  return typeof limit === 'number' ? articles.slice(0, limit) : articles;
}

export async function getCurrentArticlesAsync(
  limit?: number,
  site: SiteProfile = defaultSiteProfile
): Promise<Article[]> {
  const articles = dedupeArticlesBySlug(
    sortArticlesNewestFirst([
      ...getLocalArticlesForSite(site),
      ...(await getPublishedRadarArticlesAsArticlesAsync(limit, { site })),
    ])
  );

  return typeof limit === 'number' ? articles.slice(0, limit) : articles;
}

export function getLegacyArticles(limit?: number): Article[] {
  const articles = getArticlesForArchiveBucket('legacy');
  return typeof limit === 'number' ? articles.slice(0, limit) : articles;
}

export function getCommunityTrendingArticles(limit = communityTrendingArticleSlugs.length): Article[] {
  const prioritized = communityTrendingArticleSlugs
    .map((slug) => getArticleBySlug(slug))
    .filter((article): article is Article => Boolean(article));
  const seen = new Set<string>();

  return [...prioritized, ...getCurrentArticles()].filter((article) => {
    if (seen.has(article.slug)) {
      return false;
    }

    seen.add(article.slug);
    return true;
  }).slice(0, limit);
}

export function getArticlePage(page: number, pageSize: number) {
  const normalizedPageSize = Math.max(1, pageSize);
  const articles = getArticles();
  const totalCount = articles.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / normalizedPageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * normalizedPageSize;

  return {
    articles: articles.slice(startIndex, startIndex + normalizedPageSize),
    currentPage,
    pageSize: normalizedPageSize,
    totalCount,
    totalPages,
  };
}

export function resolveArticleArchiveFilters(
  searchParams?: ArticleArchiveSearchParams
): ResolvedArticleArchiveFilters {
  const bucket: ArticleArchiveBucket =
    searchParams?.bucket === 'legacy' ? 'legacy' : 'current';
  const year = parseArchiveNumber(searchParams?.year, { minimum: 2000, maximum: 2100 });
  const month = year
    ? parseArchiveNumber(searchParams?.month, { minimum: 1, maximum: 12 })
    : undefined;
  const page = parseArchiveNumber(searchParams?.page, { minimum: 1 }) ?? 1;

  return {
    bucket,
    series:
      searchParams?.series && isArticleSeries(searchParams.series)
        ? searchParams.series
        : undefined,
    sourcePolicy:
      searchParams?.sourcePolicy && isSourcePolicy(searchParams.sourcePolicy)
        ? searchParams.sourcePolicy
        : undefined,
    year,
    month,
    page,
  };
}

export function getArticleArchivePage(
  searchParams?: ArticleArchiveSearchParams,
  pageSize = 24
) {
  const filters = resolveArticleArchiveFilters(searchParams);
  const normalizedPageSize = Math.max(1, pageSize);
  const bucketArticles = getArticlesForArchiveBucket(filters.bucket);
  const availableYears = Array.from(
    new Set(bucketArticles.map((article) => articlePublishedParts(article).year))
  ).sort((left, right) => right - left);
  const availableMonths = filters.year
    ? Array.from(
        new Set(
          bucketArticles
            .filter((article) => articlePublishedParts(article).year === filters.year)
            .map((article) => articlePublishedParts(article).month)
        )
      ).sort((left, right) => left - right)
    : [];

  const filteredArticles = bucketArticles.filter((article) => {
    if (filters.series && article.series !== filters.series) {
      return false;
    }

    if (filters.sourcePolicy && article.sourcePolicy !== filters.sourcePolicy) {
      return false;
    }

    const publishedParts = articlePublishedParts(article);
    if (filters.year && publishedParts.year !== filters.year) {
      return false;
    }

    if (filters.month && publishedParts.month !== filters.month) {
      return false;
    }

    return true;
  });

  const totalCount = filteredArticles.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / normalizedPageSize));
  const currentPage = Math.min(Math.max(1, filters.page), totalPages);
  const startIndex = (currentPage - 1) * normalizedPageSize;

  return {
    articles: filteredArticles.slice(startIndex, startIndex + normalizedPageSize),
    currentPage,
    pageSize: normalizedPageSize,
    totalCount,
    totalPages,
    filters: {
      ...filters,
      page: currentPage,
    },
    availableYears,
    availableMonths,
  };
}

export async function getArticleArchivePageAsync(
  searchParams?: ArticleArchiveSearchParams,
  pageSize = 24,
  site: SiteProfile = defaultSiteProfile
) {
  const filters = resolveArticleArchiveFilters(searchParams);
  const normalizedPageSize = Math.max(1, pageSize);
  const bucketArticles =
    filters.bucket === 'legacy'
      ? sortArticlesNewestFirst(getImportedArticlesForSite(site))
      : dedupeArticlesBySlug(
          sortArticlesNewestFirst([
            ...getLocalArticlesForSite(site),
            ...(await getPublishedRadarArticlesAsArticlesAsync(undefined, { site })),
          ])
        );
  const availableYears = Array.from(
    new Set(bucketArticles.map((article) => articlePublishedParts(article).year))
  ).sort((left, right) => right - left);
  const availableMonths = filters.year
    ? Array.from(
        new Set(
          bucketArticles
            .filter((article) => articlePublishedParts(article).year === filters.year)
            .map((article) => articlePublishedParts(article).month)
        )
      ).sort((left, right) => left - right)
    : [];

  const filteredArticles = bucketArticles.filter((article) => {
    if (filters.series && article.series !== filters.series) {
      return false;
    }

    if (filters.sourcePolicy && article.sourcePolicy !== filters.sourcePolicy) {
      return false;
    }

    const publishedParts = articlePublishedParts(article);
    if (filters.year && publishedParts.year !== filters.year) {
      return false;
    }

    if (filters.month && publishedParts.month !== filters.month) {
      return false;
    }

    return true;
  });

  const totalCount = filteredArticles.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / normalizedPageSize));
  const currentPage = Math.min(Math.max(1, filters.page), totalPages);
  const startIndex = (currentPage - 1) * normalizedPageSize;

  return {
    articles: filteredArticles.slice(startIndex, startIndex + normalizedPageSize),
    currentPage,
    pageSize: normalizedPageSize,
    totalCount,
    totalPages,
    filters: {
      ...filters,
      page: currentPage,
    },
    availableYears,
    availableMonths,
  };
}

export function getArticleBySlug(slug: string): Article | undefined {
  return getAllArticles().find((article) => article.slug === slug);
}

export async function getArticleBySlugAsync(
  slug: string,
  site: SiteProfile = defaultSiteProfile
): Promise<Article | undefined> {
  // The editorial files have their own publishing process. Their existing
  // pages stay reachable even if the separate news service is unavailable.
  const editorial = () => [...getLocalArticlesForSite(site), ...getImportedArticlesForSite(site)].find(
    (article) => article.slug === slug
  );
  try {
    const radarArticle = await getRadarArticleBySlugAsync(slug, { site });
    return radarArticle?.isPublished ? radarArticleToArticle(radarArticle, { site }) : editorial();
  } catch (error) {
    if (!(error instanceof RadarUnavailableError)) throw error;
    const article = editorial();
    if (!article) throw error;
    return article;
  }
}

export function isLegacyArticle(
  articleOrSlug: Article | string,
  site: SiteProfile = defaultSiteProfile
): boolean {
  const slug = typeof articleOrSlug === 'string' ? articleOrSlug : articleOrSlug.slug;
  return getImportedArticlesForSite(site).some((article) => article.slug === slug);
}

export function getEvents(): Event[] {
  return events.sort(
    (left, right) => new Date(left.startDate).getTime() - new Date(right.startDate).getTime()
  );
}

const ARIZONA_UTC_OFFSET_MS = 7 * 60 * 60 * 1000; // Arizona keeps UTC-7 all year.
const DAY_MS = 24 * 60 * 60 * 1000;

// When an event is over: its end time, or without one, the end of its start
// day in Arizona.
function eventEndsAt(event: Pick<Event, 'startDate' | 'endDate'>): number {
  const end = Date.parse(event.endDate ?? '');
  if (!Number.isNaN(end)) {
    return end;
  }
  const start = Date.parse(event.startDate);
  if (Number.isNaN(start)) {
    return Number.NaN;
  }
  return Math.floor((start - ARIZONA_UTC_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS + ARIZONA_UTC_OFFSET_MS;
}

export function isPastEvent(event: Pick<Event, 'startDate' | 'endDate'>, now: Date = new Date()): boolean {
  const endsAt = eventEndsAt(event);
  return !Number.isNaN(endsAt) && endsAt <= now.getTime();
}

// Soonest first (#554).
export function getUpcomingEvents(now: Date = new Date()): Event[] {
  return getEvents().filter((event) => !isPastEvent(event, now));
}

// Most recent first.
export function getPastEvents(now: Date = new Date()): Event[] {
  return getEvents()
    .filter((event) => isPastEvent(event, now))
    .reverse();
}

export function getEventBySlug(slug: string): Event | undefined {
  return events.find((event) => event.slug === slug);
}

export function getCommunityPosts(type?: CommunityPostType): CommunityPost[] {
  const enrichedPosts = communityPosts.map((post) => ({
    ...post,
    reportCount: post.reportCount + getEntityReportCount(post.slug),
  }));
  const filtered = type ? enrichedPosts.filter((post) => post.type === type) : enrichedPosts;
  return filtered.sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
}

export function getCommunityPostBySlug(type: CommunityPostType, slug: string): CommunityPost | undefined {
  const post = communityPosts.find((item) => item.type === type && item.slug === slug);

  if (!post) {
    return undefined;
  }

  return {
    ...post,
    reportCount: post.reportCount + getEntityReportCount(post.slug),
  };
}

export function shouldNoIndexCommunityPost(post: CommunityPost): boolean {
  return post.trustLevel !== 'trusted' || post.reportCount > 0 || post.autoHidden;
}

export function getProfileBySlug(slug: string): Profile | undefined {
  return profiles.find((profile) => profile.slug === slug);
}

// Made-up sample people: the seed authors of the board posts removed in #610
// (#614) and two sample owners (#619). None has an account, claim or listing in
// production. Their public profile pages return 404; the records stay for the
// sample reviews and dashboards.
const RETIRED_PROFILE_SLUGS = new Set(['phoenix-community-team', 'newcomer-derek', 'grace-lin', 'dr-jason-wu']);

// A profile that may have a public page at /profile/<slug>.
export function getPublicProfileBySlug(slug: string): Profile | undefined {
  return RETIRED_PROFILE_SLUGS.has(slug) ? undefined : getProfileBySlug(slug);
}

export function getBusinessesByOwner(ownerProfileSlug: string): Business[] {
  return businesses.filter((business) => business.ownerProfileSlug === ownerProfileSlug);
}

export function getPostsByAuthor(authorSlug: string): CommunityPost[] {
  return communityPosts.filter((post) => post.authorSlug === authorSlug);
}

export async function getRelatedBusinesses(
  slugs: string[],
  site: SiteProfile = defaultSiteProfile
): Promise<Business[]> {
  if (!slugs.length || !hasLiveDirectoryData(site)) return [];
  // Share the public directory query with the on-ramp. A reference in an old
  // story cannot turn a hidden listing or a seed fixture into a public card.
  const listings = await getDirectoryBusinesses({}, { site, limit: 1000 });
  const bySlug = new Map(listings.filter(isPublicDirectoryBusiness).map((business) => [business.slug, business]));
  return [...new Set(slugs)]
    .map((slug) => bySlug.get(slug))
    .filter((business): business is Business => Boolean(business));
}

export function getRelatedEvents(slugs: string[]): Event[] {
  return slugs
    .map((slug) => getEventBySlug(slug))
    .filter((event): event is Event => Boolean(event));
}

export function getFeaturedEvents(): Event[] {
  return getUpcomingEvents().slice(0, 3);
}

export function getDashboardSnapshot(ownerSlug = 'grace-lin') {
  return {
    profile: getProfileBySlug(ownerSlug),
    businesses: getBusinessesByOwner(ownerSlug),
    recentReviews: reviews.filter((review) =>
      getBusinessesByOwner(ownerSlug).some((business) => business.slug === review.businessSlug)
    ),
    claims: getBusinessClaims(),
  };
}

export function getAdminSnapshot() {
  const pendingClaims = getBusinessClaims().filter((claim) => claim.status === 'pending');
  const reports = getModerationReports();
  const analytics = getAnalyticsSummary();

  return {
    pendingClaims,
    reports,
    analytics,
    flaggedPosts: getCommunityPosts().filter((post) => post.reportCount > 0 || post.autoHidden),
    editors: profiles.filter((profile) => profile.role === 'editor' || profile.role === 'moderator' || profile.role === 'admin'),
  };
}

export function getPopularCities(): string[] {
  return Array.from(new Set(businesses.map((business) => business.city)));
}

export function getAvailableLanguages(): string[] {
  return Array.from(
    new Set(
      businesses.flatMap((business) => business.languages)
    )
  );
}
