import {
  businessCategories,
  businesses as fixtureBusinesses,
} from '@/data/platform-data';
import { attachActiveDirectoryAdCampaigns } from '@/lib/directory-ads';
import { attachActiveListingPlans } from '@/lib/listing-plans';
import { normalizeWeChatId, paymentFilterOptions, type PaymentFilter } from '@/lib/business-bilingual';
import { applyBusinessDirectoryOverride } from '@/lib/business-directory-overrides';
import {
  MOST_POPULAR_DIRECTORY_BUSINESS_SLUGS,
} from '@/lib/directory-highlights';
import { getStaticDirectoryBusinessesForSite } from '@/lib/site-directory-data';
import type {
  Business,
  BusinessCategory,
  DirectoryBusinessStatusFilter,
  DirectoryStatus,
  Locale,
  SortOption,
  VerificationState,
} from '@/lib/types';
import { CHINESE_SPOKEN_LANGUAGE_VALUES, matchesLanguageFilter } from '@/lib/listing-trust';
import { isProfession } from '@/lib/professions';
import { formatPhoneNumber } from '@/lib/phone';
import { getDirectoryAiReplacementImage, resolveDirectoryHeroImage } from '@/lib/directory-ai-replacements';
import {
  canUseCitySiteBusinessImageFallback,
  getCitySiteBusinessSpecificImage,
  getCitySiteContextImage,
} from '@/lib/city-site-business-images';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import { cachedDirectoryRead } from '@/lib/directory-cache';
import { matchesDirectorySearch, parseDirectorySearch, rankDirectoryMatches, type DirectorySearchContext } from '@/lib/directory-search';
import { getPublicDataClient, getDataServiceClient } from '@/lib/directory-database';
import { isReadOnlyDirectory, directoryFixturesEnabled } from '@/lib/directory-mode';
import { readDirectorySnapshot } from '@/lib/directory-snapshot';
import { getBusinessHoursState, normalize } from '@/lib/directory-hours';
import { compareFeaturedSignals, compareLastUpdated, compareListingsByOwnerAndDetail } from '@/lib/directory-ranking';
import {
  isPublicDirectoryBusiness,
  qualifiesForHomepageFeature,
  shouldNoIndexDirectoryBusiness,
} from '@/lib/directory-visibility';

// Opening hours, ranking and visibility rules live in their own files (#660).
// Re-exported here so files that import from '@/lib/directory' stay the same.
export { getBusinessHoursState, getBusinessHoursToday, type BusinessHoursToday } from '@/lib/directory-hours';
export {
  compareFeaturedSignals,
  compareListingsByOwnerAndDetail,
  listingDetailScore,
} from '@/lib/directory-ranking';
export {
  hasGeneratedDirectoryCopy,
  hasPlaceholderDomain,
  hasPlaceholderPhone,
  hasPublicContactMethod,
  hasPublicLocation,
  isPublicDirectoryBusiness,
  qualifiesForHomepageFeature,
  shouldNoIndexDirectoryBusiness,
} from '@/lib/directory-visibility';

export type DirectoryFilters = {
  q?: string;
  city?: string;
  category?: string;
  verifiedOnly?: boolean;
  language?: string;
  payment?: PaymentFilter;
  minRating?: number;
  businessStatus?: DirectoryBusinessStatusFilter;
  newcomerFriendlyOnly?: boolean;
  sort?: SortOption;
};

type DirectoryQueryOptions = {
  excludeSlug?: string;
  includeNonPublic?: boolean;
  limit?: number;
  // The page's language, for ordering by "has a description in this language".
  locale?: Locale;
  // Static and fixture data only: skip ordering (lookups by slug).
  unsorted?: boolean;
  site?: SiteProfile;
  usePaidPromotion?: boolean;
};

export type DirectoryPage = {
  businesses: Business[];
  currentPage: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  mappedCount: number;
};

type DirectoryCategoryRow = {
  slug: string;
  name_en: string;
  name_zh_tw?: string | null;
  description_en: string;
  description_zh_tw?: string | null;
  icon: BusinessCategory['icon'];
};

type DirectoryLocalizedTextRow = {
  en?: string | null;
  zh?: string | null;
};

type DirectoryHoursRow = {
  label?: string | null;
  value?: string | null;
};

export type DirectoryBusinessRow = {
  id: string;
  slug: string;
  category_id?: string | null;
  name_en: string;
  name_zh_tw?: string | null;
  short_description_en?: string | null;
  short_description_zh_tw?: string | null;
  description_en?: string | null;
  description_zh_tw?: string | null;
  city: string;
  region?: string | null;
  address?: string | null;
  service_area_text?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  menu_url?: string | null;
  hero_image?: string | null;
  gallery?: string[] | null;
  services_json?: Array<DirectoryLocalizedTextRow | string> | null;
  languages?: string[] | null;
  wechat_id?: string | null;
  accepts_wechat_pay?: boolean | null;
  accepts_alipay?: boolean | null;
  chinese_menu_or_forms?: boolean | null;
  profession?: string | null;
  search_aliases?: string[] | null;
  verified?: boolean | null;
  bilingual?: boolean | null;
  newcomer_friendly?: boolean | null;
  sponsored?: boolean | null;
  featured?: boolean | null;
  rating?: number | string | null;
  review_count?: number | null;
  price_range?: string | null;
  hours_json?: DirectoryHoursRow[] | null;
  lat?: number | string | null;
  lng?: number | string | null;
  last_updated?: string | null;
  status?: DirectoryStatus | null;
  verification_state?: VerificationState | null;
  category?: DirectoryCategoryRow | DirectoryCategoryRow[] | null;
  owner_profile?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
};

export const launchCities = ['Phoenix', 'Chandler', 'Tempe', 'Mesa', 'Gilbert', 'Scottsdale'] as const;
export const launchCategoryShortcuts = [
  'real-estate',
  'moving',
  'medical',
  'education',
  'dining',
] as const;

const FEATURED_HOME_THRESHOLD = 4;
const DIRECTORY_PAGE_FETCH_LIMIT = 1000;
const SEARCH_DOMINANT_TOTAL_THRESHOLD = 100;
const SEARCH_DOMINANT_CATEGORY_THRESHOLD = 5;
type Coordinates = NonNullable<Business['coordinates']>;

const searchDominantCategories = [
  'real-estate',
  'legal-finance',
  'medical',
  'dining',
  'moving',
  'education',
] as const;
const BASE_DIRECTORY_SELECT_FIELDS = `
  id,
  slug,
  name_en,
  name_zh_tw,
  short_description_en,
  short_description_zh_tw,
  description_en,
  description_zh_tw,
  city,
  region,
  address,
  service_area_text,
  phone,
  email,
  website,
  hero_image,
  gallery,
  languages,
  search_aliases,
  verified,
  bilingual,
  newcomer_friendly,
  sponsored,
  featured,
  rating,
  review_count,
  lat,
  lng,
  last_updated,
  status,
  verification_state,
  owner_profile:profiles!businesses_owner_profile_id_fkey (
    slug
  ),
  category:business_categories!inner (
    slug,
    name_en,
    name_zh_tw,
    description_en,
    description_zh_tw,
    icon
  )
`;
const DIRECTORY_SELECT_FIELDS = `
  ${BASE_DIRECTORY_SELECT_FIELDS},
  menu_url,
  services_json,
  price_range,
  hours_json,
  wechat_id,
  accepts_wechat_pay,
  accepts_alipay,
  chinese_menu_or_forms
`;

// Tried first; if the profession column is not there yet (migration not
// applied), queries fall back to the field lists above (#533).
const PROFESSION_DIRECTORY_SELECT_FIELDS = `
  ${DIRECTORY_SELECT_FIELDS},
  profession
`;

const SELECT_FIELD_TIERS = [PROFESSION_DIRECTORY_SELECT_FIELDS, DIRECTORY_SELECT_FIELDS, BASE_DIRECTORY_SELECT_FIELDS];

function getDirectoryDbClient() {
  return getDataServiceClient() ?? getPublicDataClient();
}

export function matchesPaymentFilter(business: Business, payment?: PaymentFilter): boolean {
  if (payment === 'wechat-pay') {
    return Boolean(business.acceptsWeChatPay);
  }
  if (payment === 'alipay') {
    return Boolean(business.acceptsAlipay);
  }
  return true;
}

export function countActiveDirectoryFilters(filters: DirectoryFilters): number {
  let count = 0;

  if (normalize(filters.q)) {
    count += 1;
  }
  if (filters.city) {
    count += 1;
  }
  if (filters.category) {
    count += 1;
  }
  if (filters.language) {
    count += 1;
  }
  if (filters.payment) {
    count += 1;
  }
  if (filters.minRating) {
    count += 1;
  }
  if (filters.businessStatus) {
    count += 1;
  }
  if (filters.verifiedOnly) {
    count += 1;
  }
  if (filters.newcomerFriendlyOnly) {
    count += 1;
  }
  if (filters.sort && filters.sort !== 'featured') {
    count += 1;
  }

  return count;
}

function parseNumber(value?: string | number | null): number | undefined {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string' && value.length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function parseCoordinates(row: DirectoryBusinessRow): Coordinates | undefined {
  const lat = parseNumber(typeof row.lat === 'string' ? row.lat.trim() : row.lat);
  const lng = parseNumber(typeof row.lng === 'string' ? row.lng.trim() : row.lng);
  if (lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return;
  return { lat, lng };
}

function parseServiceRows(rows?: DirectoryBusinessRow['services_json']): Business['services'] {
  if (!rows?.length) {
    return [];
  }

  return rows.reduce<Business['services']>((accumulator, row) => {
    if (typeof row === 'string') {
      const value = row.trim();
      if (value) {
        accumulator.push({ en: value });
      }
      return accumulator;
    }

    const english = row.en?.trim();
    const chinese = row.zh?.trim();
    if (!english && !chinese) {
      return accumulator;
    }

    accumulator.push({
      en: english ?? chinese ?? '',
      zh: chinese ?? english,
    });
    return accumulator;
  }, []);
}

function parseHoursRows(rows?: DirectoryBusinessRow['hours_json']): Business['hours'] {
  if (!rows?.length) {
    return [];
  }

  return rows.reduce<Business['hours']>((accumulator, row) => {
    const label = row.label?.trim();
    const value = row.value?.trim();
    if (!label || !value) {
      return accumulator;
    }

    accumulator.push({ label, value });
    return accumulator;
  }, []);
}

function getDistanceMiles(from: Coordinates, to: Coordinates): number {
  const earthRadiusMiles = 3958.8;
  const latDelta = ((to.lat - from.lat) * Math.PI) / 180;
  const lngDelta = ((to.lng - from.lng) * Math.PI) / 180;
  const fromLat = (from.lat * Math.PI) / 180;
  const toLat = (to.lat * Math.PI) / 180;
  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(fromLat) * Math.cos(toLat) * Math.sin(lngDelta / 2) ** 2;

  return 2 * earthRadiusMiles * Math.asin(Math.sqrt(haversine));
}

function getDistanceReferencePoint(
  businesses: Business[],
  filters: DirectoryFilters
): Coordinates | undefined {
  if (filters.sort !== 'distance' || !filters.city) {
    return undefined;
  }

  const cityBusinesses = businesses.filter(
    (business): business is Business & { coordinates: Coordinates } =>
      normalize(business.city) === normalize(filters.city) && Boolean(business.coordinates)
  );

  if (cityBusinesses.length === 0) {
    return undefined;
  }

  const totals = cityBusinesses.reduce(
    (accumulator, business) => ({
      lat: accumulator.lat + business.coordinates.lat,
      lng: accumulator.lng + business.coordinates.lng,
    }),
    { lat: 0, lng: 0 }
  );

  return {
    lat: totals.lat / cityBusinesses.length,
    lng: totals.lng / cityBusinesses.length,
  };
}

function toCategoryRecord(row: DirectoryCategoryRow): BusinessCategory {
  return {
    slug: row.slug,
    name: {
      en: row.name_en,
      zh: row.name_zh_tw ?? row.name_en,
    },
    description: {
      en: row.description_en,
      zh: row.description_zh_tw ?? row.description_en,
    },
    icon: row.icon,
  };
}

function categoryFromRow(row: DirectoryBusinessRow): BusinessCategory | undefined {
  if (!row.category) {
    return undefined;
  }

  const category = Array.isArray(row.category) ? row.category[0] : row.category;
  return category ? toCategoryRecord(category) : undefined;
}

function ownerProfileSlugFromRow(row: DirectoryBusinessRow): string | undefined {
  if (!row.owner_profile) {
    return undefined;
  }

  const ownerProfile = Array.isArray(row.owner_profile) ? row.owner_profile[0] : row.owner_profile;
  const slug = ownerProfile?.slug?.trim();
  return slug || undefined;
}

let snapshotCache: { input: ReturnType<typeof readDirectorySnapshot>; visible: Business[] } | undefined;

// A snapshot may only contain public fields. Never attach owner data, billing
// state, contact emails or live campaigns to it, even if credentials are set.
function getSnapshotBusinesses(): Business[] {
  let snapshot;
  try {
    snapshot = readDirectorySnapshot();
  } catch {
    // Keep independent routes (including community pages) usable. The public
    // directory request gate returns a retryable 503 for an unusable export.
    return [];
  }
  if (snapshot === snapshotCache?.input) return snapshotCache.visible;
  const categories = new Map(businessCategories.map((category) => [category.slug, category]));
  const visible = snapshot.listings.flatMap(({ category_slug, ...row }) => {
    const category = categories.get(category_slug);
    if (!category) return [];
    const business = rowToBusiness({
      ...row,
      id: row.slug,
      category: {
        slug: category.slug, name_en: category.name.en, name_zh_tw: category.name.zh,
        description_en: category.description.en, description_zh_tw: category.description.zh, icon: category.icon,
      },
    });
    return isPublicDirectoryBusiness(business) ? [business] : [];
  });
  snapshotCache = { input: snapshot, visible };
  return visible;
}

function getNonArizonaDirectoryImageFallback(business: Business, site?: SiteProfile): string | undefined {
  if (!canUseCitySiteBusinessImageFallback(site)) {
    return undefined;
  }

  return getCitySiteBusinessSpecificImage(business.slug) ?? getCitySiteContextImage(site);
}

function mapFixtureBusiness(business: Business, site?: SiteProfile): Business {
  const heroImage =
    getDirectoryAiReplacementImage(business.slug, business.heroImage) ??
    getNonArizonaDirectoryImageFallback(business, site);
  const gallery = business.gallery.length > 0 ? business.gallery : heroImage ? Array(4).fill(heroImage) : [];

  return applyBusinessDirectoryOverride({
    ...business,
    legacySponsored: business.legacySponsored ?? business.sponsored,
    serviceAreaText: business.serviceAreaText,
    phone: formatPhoneNumber(business.phone),
    heroImage,
    gallery,
    // Static imports in other metros have their own review process. Preserve
    // their pre-existing phone filter until their publishers review those rows.
    status: site && site.key !== 'arizona' && business.phone?.replace(/\D/g, '').includes('555')
      ? 'suppressed' : business.status ?? 'live',
    verificationState: business.verificationState ?? (business.verified ? 'editor_verified' : 'unverified'),
  });
}

function mapFixtureCategory(slug: string): BusinessCategory | undefined {
  return businessCategories.find((category) => category.slug === slug);
}

export function rowToBusiness(row: DirectoryBusinessRow): Business {
  const category = categoryFromRow(row);
  const website = row.website ?? undefined;
  const verificationState = row.verification_state ?? (row.verified ? 'editor_verified' : 'unverified');

  return applyBusinessDirectoryOverride({
    id: row.id,
    slug: row.slug,
    name: {
      en: row.name_en,
      zh: row.name_zh_tw ?? row.name_en,
    },
    categorySlug: category?.slug ?? '',
    city: row.city,
    region: row.region ?? row.city,
    address: row.address ?? undefined,
    serviceAreaText: row.service_area_text ?? undefined,
    phone: formatPhoneNumber(row.phone),
    email: row.email ?? undefined,
    website,
    menuUrl: row.menu_url ?? undefined,
    heroImage: resolveDirectoryHeroImage({
      slug: row.slug,
      heroImage: row.hero_image,
      claimed: verificationState === 'claimed' || Boolean(ownerProfileSlugFromRow(row)),
    }),
    gallery: row.gallery ?? [],
    shortDescription: {
      en: row.short_description_en ?? row.description_en ?? row.name_en,
      zh: row.short_description_zh_tw ?? row.short_description_en ?? row.description_zh_tw ?? row.description_en ?? row.name_en,
    },
    description: {
      en: row.description_en ?? row.short_description_en ?? row.name_en,
      zh: row.description_zh_tw ?? row.description_en ?? row.short_description_zh_tw ?? row.short_description_en ?? row.name_en,
    },
    services: parseServiceRows(row.services_json),
    languages: (row.languages ?? []) as Business['languages'],
    wechatId: normalizeWeChatId(row.wechat_id),
    acceptsWeChatPay: row.accepts_wechat_pay ?? false,
    acceptsAlipay: row.accepts_alipay ?? false,
    chineseMenuOrForms: row.chinese_menu_or_forms ?? false,
    profession: isProfession(row.profession) ? row.profession : undefined,
    searchAliases: row.search_aliases ?? [],
    verified: row.verified ?? verificationState !== 'unverified',
    bilingual: row.bilingual ?? Boolean(row.languages?.some((item) => /mandarin|cantonese|chinese|taiwanese/i.test(item))),
    newcomerFriendly: row.newcomer_friendly ?? false,
    sponsored: row.sponsored ?? false,
    legacySponsored: row.sponsored ?? false,
    featured: row.featured ?? false,
    ownerProfileSlug: ownerProfileSlugFromRow(row),
    rating: parseNumber(row.rating) ?? 0,
    reviewCount: row.review_count ?? 0,
    priceRange: row.price_range ?? undefined,
    lastUpdated: row.last_updated ?? '',
    status: row.status ?? 'pending_review',
    verificationState,
    hours: parseHoursRows(row.hours_json),
    coordinates: parseCoordinates(row),
  });
}

// "Similar businesses" on a business page (issue #473): same category, same
// city first, and only listings with real details (ones we let search engines
// index), so a thin import never points at another thin one.
export function selectSimilarBusinesses(business: Business, candidates: Business[], limit = 2): Business[] {
  const sensible = candidates.filter(
    (candidate) =>
      candidate.slug !== business.slug &&
      candidate.categorySlug === business.categorySlug &&
      !shouldNoIndexDirectoryBusiness(candidate)
  );
  const sameCity = sensible.filter((candidate) => candidate.city === business.city);
  const otherCities = sensible.filter((candidate) => candidate.city !== business.city);
  return [...sameCity, ...otherCities].slice(0, limit);
}

function sortBusinesses(
  left: Business,
  right: Business,
  sort: SortOption,
  referencePoint?: Coordinates,
  options: {
    locale?: Locale;
    usePaidPromotion?: boolean;
  } = {}
): number {
  if (sort === 'distance' && referencePoint) {
    const leftDistance = left.coordinates ? getDistanceMiles(referencePoint, left.coordinates) : Number.POSITIVE_INFINITY;
    const rightDistance = right.coordinates ? getDistanceMiles(referencePoint, right.coordinates) : Number.POSITIVE_INFINITY;
    // Two missing locations compare equally and must reach the same final
    // tie-breaker. Infinity minus infinity would stop here with NaN.
    if (leftDistance !== rightDistance) {
      return leftDistance - rightDistance;
    }
  }

  if (sort === 'alphabetical') {
    const nameDelta = left.name.en.localeCompare(right.name.en, 'en', { sensitivity: 'base' });
    if (nameDelta !== 0) {
      return nameDelta;
    }
  }

  if (sort === 'newest') {
    const updatedDelta = compareLastUpdated(left, right);
    if (updatedDelta !== 0) {
      return updatedDelta;
    }
  }

  const featuredSignalDelta = compareFeaturedSignals(left, right, options.usePaidPromotion);
  if (featuredSignalDelta !== 0) {
    return featuredSignalDelta;
  }

  return compareListingsByOwnerAndDetail(left, right, options.locale);
}

type DirectorySupabaseQuery = {
  contains(column: string, value: readonly unknown[]): DirectorySupabaseQuery;
  eq(column: string, value: unknown): DirectorySupabaseQuery;
  gte(column: string, value: unknown): DirectorySupabaseQuery;
  ilike(column: string, value: string): DirectorySupabaseQuery;
  in(column: string, values: readonly unknown[]): DirectorySupabaseQuery;
  limit(count: number): DirectorySupabaseQuery;
  neq(column: string, value: unknown): DirectorySupabaseQuery;
  order(column: string, options: { ascending: boolean; nullsFirst?: boolean }): DirectorySupabaseQuery;
  overlaps(column: string, value: readonly unknown[]): DirectorySupabaseQuery;
};

export function applyDirectoryQueryFilters<T extends DirectorySupabaseQuery>(
  query: T,
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): T {
  let nextQuery = query;

  if (options.excludeSlug) {
    nextQuery = nextQuery.neq('slug', options.excludeSlug) as T;
  }

  if (!options.includeNonPublic) {
    nextQuery = nextQuery.eq('status', 'live') as T;
  }

  if (filters.city) {
    nextQuery = nextQuery.ilike('city', filters.city) as T;
  }

  if (filters.category) {
    nextQuery = nextQuery.eq('category.slug', filters.category) as T;
  }

  if (filters.verifiedOnly) {
    nextQuery = nextQuery.neq('verification_state', 'unverified') as T;
  }

  if (filters.language === 'Chinese') {
    nextQuery = nextQuery.overlaps('languages', [...CHINESE_SPOKEN_LANGUAGE_VALUES]) as T;
  } else if (filters.language) {
    nextQuery = nextQuery.contains('languages', [filters.language]) as T;
  }

  if (filters.payment === 'wechat-pay') {
    nextQuery = nextQuery.eq('accepts_wechat_pay', true) as T;
  } else if (filters.payment === 'alipay') {
    nextQuery = nextQuery.eq('accepts_alipay', true) as T;
  }

  if (filters.minRating) {
    nextQuery = nextQuery.gte('rating', filters.minRating) as T;
  }

  if (filters.newcomerFriendlyOnly) {
    nextQuery = nextQuery.eq('newcomer_friendly', true) as T;
  }

  // filters.q is not sent to the database: its word index cannot split Chinese,
  // so search runs in code over the loaded listings (#545).
  return nextQuery;
}

export function applyDirectoryQuerySort<T extends Pick<DirectorySupabaseQuery, 'order'>>(
  query: T,
  sort: SortOption
): T {
  if (sort === 'alphabetical') {
    return query.order('name_en', { ascending: true }).order('slug', { ascending: true }) as unknown as T;
  }

  if (sort === 'newest') {
    return query.order('last_updated', { ascending: false, nullsFirst: false }).order('slug', { ascending: true }) as unknown as T;
  }

  // No rating or review_count: those numbers are not from reviews on this site.
  // Ascending puts listings with an owner first (Postgres sorts NULLs last).
  return query
    .order('featured', { ascending: false })
    .order('sponsored', { ascending: false })
    .order('owner_profile_id', { ascending: true })
    .order('name_en', { ascending: true })
    .order('slug', { ascending: true }) as unknown as T;
}

function applyClientFilters(
  businesses: Business[],
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Business[] {
  const sort = filters.sort ?? 'featured';
  const filtered = businesses.filter((business) => {
    if (options.excludeSlug && business.slug === options.excludeSlug) {
      return false;
    }

    if (!options.includeNonPublic && !isPublicDirectoryBusiness(business)) {
      return false;
    }

    if (filters.category && business.categorySlug !== filters.category) {
      return false;
    }

    if (filters.verifiedOnly && business.verificationState === 'unverified') {
      return false;
    }

    if (filters.language && !matchesLanguageFilter(business.languages, filters.language)) {
      return false;
    }

    if (!matchesPaymentFilter(business, filters.payment)) {
      return false;
    }

    if (filters.minRating && business.rating < filters.minRating) {
      return false;
    }

    if (filters.businessStatus) {
      const hoursState = getBusinessHoursState(business);
      if (filters.businessStatus === 'open_now' && hoursState !== 'open') {
        return false;
      }
      if (filters.businessStatus === 'closed_now' && hoursState !== 'closed') {
        return false;
      }
    }

    if (filters.newcomerFriendlyOnly && !business.newcomerFriendly) {
      return false;
    }

    return true;
  });

  const referencePoint = getDistanceReferencePoint(filtered, filters);
  return filtered
    .sort((left, right) => sortBusinesses(left, right, sort, referencePoint, options))
    .slice(0, options.limit);
}

function dedupeDirectoryBusinessRowsBySlug(rows: DirectoryBusinessRow[]): DirectoryBusinessRow[] {
  const seen = new Set<string>();

  return rows.filter((row) => {
    if (seen.has(row.slug)) {
      return false;
    }

    seen.add(row.slug);
    return true;
  });
}

async function runSupabaseBusinessQuery(
  filters: DirectoryFilters,
  options: DirectoryQueryOptions,
  selectFields: string
): Promise<{ data: DirectoryBusinessRow[] | null; error: unknown }> {
  const client = getDirectoryDbClient();
  if (!client) {
    return { data: null, error: null };
  }

  const sort = filters.sort ?? 'featured';
  let query = client.from('businesses').select(selectFields);
  query = applyDirectoryQueryFilters(query, filters, options);
  query = applyDirectoryQuerySort(query, sort);
  query = query.limit(options.limit ?? 250);

  const { data, error } = await query;
  return {
    data: data as DirectoryBusinessRow[] | null,
    error,
  };
}

// Retry only an older schema. In particular a quota rejection or timeout
// should never fan out into three identical failing requests.
function canTryOlderFields(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  if ('code' in error) return error.code === '42703' || error.code === 'PGRST204';
  return 'message' in error && typeof error.message === 'string' &&
    /^column (?:businesses\.)?[a-z_]+ does not exist$/i.test(error.message);
}

async function runSupabaseBusinessQueryWithFallback(
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Promise<DirectoryBusinessRow[] | null> {
  for (const fields of SELECT_FIELD_TIERS) {
    const result = await runSupabaseBusinessQuery(filters, options, fields);
    if (!result.error && result.data) {
      return result.data;
    }
    if (!canTryOlderFields(result.error)) break;
  }

  return null;
}

async function querySupabaseMostPopularBusinesses(
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Promise<DirectoryBusinessRow[] | null> {
  const client = getDirectoryDbClient();
  if (!client) {
    return null;
  }
  const activeClient = client;

  async function runPriorityQuery(selectFields: string) {
    let query = activeClient
      .from('businesses')
      .select(selectFields)
      .in('slug', [...MOST_POPULAR_DIRECTORY_BUSINESS_SLUGS]);

    query = applyDirectoryQueryFilters(query, filters, options);
    query = query.limit(MOST_POPULAR_DIRECTORY_BUSINESS_SLUGS.length);

    const { data, error } = await query;
    return {
      data: data as DirectoryBusinessRow[] | null,
      error,
    };
  }

  let result = await runPriorityQuery(DIRECTORY_SELECT_FIELDS);
  if (canTryOlderFields(result.error)) {
    result = await runPriorityQuery(BASE_DIRECTORY_SELECT_FIELDS);
  }

  return result.error || !result.data ? null : result.data;
}

// A public placement only needs its tracking id and two ranking signals.
// Keep campaign ownership, billing details and private metrics out of this cache.
function publicListing(business: Business): Business {
  if (!business.activeDirectoryAdCampaign) return business;
  const { id, startsAt, remainingBudgetCents } = business.activeDirectoryAdCampaign;
  return { ...business, activeDirectoryAdCampaign: { id, startsAt, remainingBudgetCents } };
}

// Cache the eligible rows selected by the database, before page-specific
// filtering or sorting. Locale, paid placement and search never change the SQL.
async function querySupabaseBusinesses(
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Promise<Business[] | null> {
  if (!getDirectoryDbClient()) {
    return null;
  }

  if (options.includeNonPublic) {
    const rows = await loadSupabaseBusinesses(filters, options);
    return rows && applyClientFilters(rows, filters, options);
  }

  // Keep every database predicate and its pre-limit ordering in the key.
  // A city or language may have matches beyond the first unfiltered page.
  const selection: DirectoryFilters = {
    city: filters.city,
    category: filters.category,
    verifiedOnly: filters.verifiedOnly,
    language: filters.language,
    payment: filters.payment,
    minRating: filters.minRating,
    newcomerFriendlyOnly: filters.newcomerFriendlyOnly,
    sort: filters.sort === 'alphabetical' || filters.sort === 'newest' ? filters.sort : 'featured',
  };
  const bounds = {
    excludeSlug: options.excludeSlug,
    limit: Math.min(options.limit ?? 250, DIRECTORY_PAGE_FETCH_LIMIT),
  };
  const site = options.site ?? defaultSiteProfile;
  const rows = await cachedDirectoryRead(
    `public-businesses:${site.key}:${JSON.stringify([selection, bounds])}`,
    () => loadSupabaseBusinesses(selection, bounds),
    { shouldCache: (value) => value !== null }
  );
  // applyClientFilters creates a new array and evaluates open hours at read time.
  return rows && applyClientFilters(rows, filters, options);
}

async function loadSupabaseBusinesses(
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Promise<Business[] | null> {
  const data = await runSupabaseBusinessQueryWithFallback(filters, options);
  if (!data) {
    return null;
  }

  const mostPopularRows = data.length >= (options.limit ?? 250)
    ? await querySupabaseMostPopularBusinesses(filters, options)
    : [];
  const mergedRows = dedupeDirectoryBusinessRowsBySlug([
    ...(mostPopularRows ?? []),
    ...data,
  ]);

  const mapped = mergedRows.map(rowToBusiness);
  const eligible = options.includeNonPublic ? mapped : mapped.filter(isPublicDirectoryBusiness);
  const businesses = await attachActiveListingPlans(
    await attachActiveDirectoryAdCampaigns(eligible)
  );
  return options.includeNonPublic ? businesses : businesses.map(publicListing);
}

function queryStaticBusinesses(
  sourceBusinesses: Business[],
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {},
  mapImportedRows = true
): Business[] {
  const sort = filters.sort ?? 'featured';
  const searchContext = directorySearchContext(options.site);
  const search = parseDirectorySearch(filters.q, searchContext);
  const mapped = mapImportedRows ? sourceBusinesses.map((business) => mapFixtureBusiness(business, options.site)) : sourceBusinesses;
  const filtered = mapped.filter((business) => {
    if (options.excludeSlug && business.slug === options.excludeSlug) {
      return false;
    }

    if (filters.city && normalize(business.city) !== normalize(filters.city)) {
      return false;
    }

    if (filters.category && business.categorySlug !== filters.category) {
      return false;
    }

    if (filters.verifiedOnly && business.verificationState === 'unverified') {
      return false;
    }

    if (filters.language && !matchesLanguageFilter(business.languages, filters.language)) {
      return false;
    }

    if (!matchesPaymentFilter(business, filters.payment)) {
      return false;
    }

    if (filters.minRating && business.rating < filters.minRating) {
      return false;
    }

    if (filters.businessStatus) {
      const hoursState = getBusinessHoursState(business);
      if (filters.businessStatus === 'open_now' && hoursState !== 'open') {
        return false;
      }
      if (filters.businessStatus === 'closed_now' && hoursState !== 'closed') {
        return false;
      }
    }

    if (filters.newcomerFriendlyOnly && !business.newcomerFriendly) {
      return false;
    }

    if (!options.includeNonPublic && !isPublicDirectoryBusiness(business)) {
      return false;
    }

    return !search || matchesDirectorySearch(business, search, searchContext);
  });

  // Measure from mapped matches, excluding unrelated categories and withheld rows.
  const referencePoint = getDistanceReferencePoint(filtered, filters);
  // A lookup by slug needs no order; sorting every listing per lookup is slow.
  const ordered = options.unsorted
    ? filtered
    : filtered.sort((left, right) => sortBusinesses(left, right, sort, referencePoint, options));
  const useRelevance = sort === 'featured' || (sort === 'distance' && !referencePoint);
  return (search && !options.unsorted && useRelevance
    ? rankDirectoryMatches(ordered, search, searchContext)
    : ordered).slice(0, options.limit);
}

function directorySearchContext(site?: SiteProfile): DirectorySearchContext {
  return { cityNamesZh: (site ?? defaultSiteProfile).directory.cityNamesZh };
}

function queryFixtureBusinesses(filters: DirectoryFilters, options: DirectoryQueryOptions = {}): Business[] {
  return queryStaticBusinesses(fixtureBusinesses, filters, options);
}

function querySiteStaticBusinesses(
  site: SiteProfile,
  filters: DirectoryFilters,
  options: DirectoryQueryOptions = {}
): Business[] {
  const businesses = getStaticDirectoryBusinessesForSite(site);
  if (businesses) {
    return queryStaticBusinesses(businesses, filters, options);
  }

  return [];
}

function shouldUseDefaultDirectorySource(site: SiteProfile): boolean {
  return site.key === defaultSiteProfile.key && site.directory.allowDefaultFallback;
}

export async function getDirectoryBusinesses(
  filters: DirectoryFilters = {},
  options: DirectoryQueryOptions = {}
): Promise<Business[]> {
  const site = options.site ?? defaultSiteProfile;
  if (!hasLiveDirectoryData(site)) {
    return [];
  }

  if (!shouldUseDefaultDirectorySource(site)) {
    return querySiteStaticBusinesses(site, filters, options);
  }

  if (isReadOnlyDirectory()) {
    return queryStaticBusinesses(getSnapshotBusinesses(), filters, options, false);
  }

  if (directoryFixturesEnabled()) {
    return queryFixtureBusinesses(filters, options);
  }

  // Search runs in code (#545): load the listings without the query, so every
  // search shares one cached load, then keep the matches.
  const { q, ...databaseFilters } = filters;
  const searchContext = directorySearchContext(site);
  const search = parseDirectorySearch(q, searchContext);
  // Only matching pins contribute to the center. Apply the map order after text search.
  const mapSearch = search && filters.sort === 'distance';
  const results = await querySupabaseBusinesses(
    mapSearch ? { ...databaseFilters, sort: 'featured' } : databaseFilters,
    search ? { ...options, limit: DIRECTORY_PAGE_FETCH_LIMIT } : options
  );
  if (results) {
    if (!search) return results;
    const matches = results.filter((business) => matchesDirectorySearch(business, search, searchContext));
    if (mapSearch) {
      const referencePoint = getDistanceReferencePoint(matches, filters);
      if (referencePoint) {
        return matches.sort((a, b) => sortBusinesses(a, b, 'distance', referencePoint, options)).slice(0, options.limit);
      }
    }
    return (!filters.sort || filters.sort === 'featured' || mapSearch
      ? rankDirectoryMatches(matches, search, searchContext)
      : matches).slice(0, options.limit);
  }

  // No network failure is permission to republish withdrawn fixture rows.
  // The request gate supplies 503 for unavailable directory routes.
  return [];
}

export async function getDirectoryPage(
  filters: DirectoryFilters = {},
  page = 1,
  pageSize = 24,
  options: DirectoryQueryOptions = {}
): Promise<DirectoryPage> {
  const normalizedPageSize = Math.max(1, Math.floor(pageSize));
  const requestedPage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  // Public-directory gating still happens client-side, so we page after loading the filtered set.
  const businesses = await getDirectoryBusinesses(filters, {
    ...options,
    limit: DIRECTORY_PAGE_FETCH_LIMIT,
  });
  const totalCount = businesses.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / normalizedPageSize));
  const currentPage = Math.min(Math.max(1, requestedPage), totalPages);
  const startIndex = (currentPage - 1) * normalizedPageSize;

  return {
    businesses: businesses.slice(startIndex, startIndex + normalizedPageSize),
    currentPage,
    pageSize: normalizedPageSize,
    totalCount,
    totalPages,
    mappedCount: businesses.filter((business) => business.coordinates).length,
  };
}

// One listing by slug with its active plans and campaigns, or null when the
// query fails or finds nothing. A missing record must stay missing.
async function loadSupabaseBusinessBySlug(
  client: NonNullable<ReturnType<typeof getDirectoryDbClient>>,
  slug: string,
  includeNonPublic = false
): Promise<Business | null> {
  let data: DirectoryBusinessRow | null = null;
  for (const fields of SELECT_FIELD_TIERS) {
    const result = await client.from('businesses').select(fields).eq('slug', slug).maybeSingle();
    if (!result.error && result.data) {
      data = result.data as unknown as DirectoryBusinessRow;
      break;
    }
    if (!canTryOlderFields(result.error)) {
      // A missing listing, quota restriction or outage cannot use an older field set.
      return null;
    }
  }

  if (!data) {
    return null;
  }

  const mapped = rowToBusiness(data);
  if (!includeNonPublic && !isPublicDirectoryBusiness(mapped)) return null;
  const [business] = await attachActiveListingPlans(await attachActiveDirectoryAdCampaigns([mapped]));
  if (!business) return null;
  return includeNonPublic ? business : publicListing(business);
}

export async function getDirectoryBusinessBySlug(slug: string, options: DirectoryQueryOptions = {}): Promise<Business | undefined> {
  const site = options.site ?? defaultSiteProfile;
  if (!hasLiveDirectoryData(site)) {
    return undefined;
  }

  if (!shouldUseDefaultDirectorySource(site)) {
    const business = querySiteStaticBusinesses(site, {}, { ...options, includeNonPublic: true, unsorted: true }).find(
      (item) => item.slug === slug
    );
    if (!business) {
      return undefined;
    }

    return options.includeNonPublic || isPublicDirectoryBusiness(business) ? business : undefined;
  }

  if (isReadOnlyDirectory()) {
    return getSnapshotBusinesses().find((business) => business.slug === slug);
  }

  if (directoryFixturesEnabled()) {
    const business = queryFixtureBusinesses({}, { includeNonPublic: true, unsorted: true }).find((item) => item.slug === slug);
    if (!business) {
      return undefined;
    }

    return options.includeNonPublic || isPublicDirectoryBusiness(business) ? business : undefined;
  }

  const client = getDirectoryDbClient();
  if (client) {
    if (options.includeNonPublic) {
      return (await loadSupabaseBusinessBySlug(client, slug, true)) ?? undefined;
    }
    const business = await cachedDirectoryRead(
      `business:${site.key}:${slug}`,
      () => loadSupabaseBusinessBySlug(client, slug),
      { shouldCache: (value) => value !== null }
    );

    return business ?? undefined;
  }

  return undefined;
}

export async function getDirectoryCategories(site: SiteProfile = defaultSiteProfile): Promise<BusinessCategory[]> {
  if (!hasLiveDirectoryData(site)) {
    return [];
  }

  if (!shouldUseDefaultDirectorySource(site)) {
    const allowedSlugs = new Set(site.directory.categorySlugs);
    return businessCategories.filter((category) => allowedSlugs.has(category.slug));
  }

  if (isReadOnlyDirectory() || directoryFixturesEnabled()) {
    return businessCategories;
  }

  const client = getDirectoryDbClient();
  if (client) {
    const categories = await cachedDirectoryRead(
      'categories',
      async () => {
        const { data, error } = await client
          .from('business_categories')
          .select('slug, name_en, name_zh_tw, description_en, description_zh_tw, icon')
          .order('name_en', { ascending: true });
        return !error && data ? data.map((row) => toCategoryRecord(row as DirectoryCategoryRow)) : null;
      },
      { shouldCache: (value) => value !== null }
    );

    if (categories) {
      return [...categories];
    }
  }

  return businessCategories;
}

export async function getDirectoryBusinessCategoriesBySlug(
  site: SiteProfile = defaultSiteProfile
): Promise<Record<string, BusinessCategory>> {
  const categories = await getDirectoryCategories(site);
  return categories.reduce<Record<string, BusinessCategory>>((accumulator, category) => {
    accumulator[category.slug] = category;
    return accumulator;
  }, {});
}

export async function getDirectoryFilterOptions(site: SiteProfile = defaultSiteProfile) {
  const [categories, businesses] = await Promise.all([
    getDirectoryCategories(site),
    getDirectoryBusinesses({}, { limit: DIRECTORY_PAGE_FETCH_LIMIT, site }),
  ]);

  const cities = Array.from(new Set(businesses.map((business) => business.city))).sort((left, right) =>
    left.localeCompare(right)
  );
  const languages = Array.from(
    new Set(
      businesses.flatMap((business) => business.languages)
    )
  ).sort((left, right) => left.localeCompare(right));
  // Listings per category, so pages can tell which category landing pages are indexable.
  const categoryCounts = businesses.reduce<Record<string, number>>((counts, business) => {
    counts[business.categorySlug] = (counts[business.categorySlug] ?? 0) + 1;
    return counts;
  }, {});

  return {
    categories,
    cities,
    languages,
    categoryCounts,
    // Only disable map ordering if a complete read proves the city has no pins.
    mappedCities: businesses.length < DIRECTORY_PAGE_FETCH_LIMIT
      ? Array.from(new Set(businesses.filter((item) => item.coordinates).map((item) => item.city)))
      : undefined,
    // A capped database read might miss listings the payment query can find.
    // Hide empty options only when we have the whole public Arizona directory.
    payments: site.key === 'arizona' && businesses.length < DIRECTORY_PAGE_FETCH_LIMIT
      ? paymentFilterOptions.filter((payment) => businesses.some((business) => matchesPaymentFilter(business, payment)))
      : paymentFilterOptions,
  };
}

export async function getHomepageFeaturedBusinesses(site: SiteProfile = defaultSiteProfile): Promise<Business[]> {
  const businesses = await getDirectoryBusinesses({ sort: 'featured' }, { limit: 24, site });
  const featured = businesses.filter(qualifiesForHomepageFeature).slice(0, FEATURED_HOME_THRESHOLD);
  return featured.length >= FEATURED_HOME_THRESHOLD ? featured : [];
}

export async function getDirectoryCoverageSummary(site: SiteProfile = defaultSiteProfile) {
  const businesses = await getDirectoryBusinesses({}, { limit: 1000, site });
  const counts = businesses.reduce<Record<string, number>>((accumulator, business) => {
    accumulator[business.categorySlug] = (accumulator[business.categorySlug] ?? 0) + 1;
    return accumulator;
  }, {});

  const hasSearchDominantCoverage =
    businesses.length >= SEARCH_DOMINANT_TOTAL_THRESHOLD &&
    searchDominantCategories.every((category) => (counts[category] ?? 0) >= SEARCH_DOMINANT_CATEGORY_THRESHOLD);

  return {
    totalLiveListings: businesses.length,
    countsByCategory: counts,
    hasSearchDominantCoverage,
  };
}

export async function getDirectoryBusinessSlugs(site: SiteProfile = defaultSiteProfile): Promise<string[]> {
  // A single source of visibility, including linked owner checks and editorial
  // holds. This shares the public listing cache with navigation and sitemaps.
  const businesses = await getDirectoryBusinesses({}, { site, limit: DIRECTORY_PAGE_FETCH_LIMIT });
  return businesses.map((business) => business.slug);
}

export function getCategoryForBusiness(business: Business): BusinessCategory | undefined {
  return mapFixtureCategory(business.categorySlug);
}
