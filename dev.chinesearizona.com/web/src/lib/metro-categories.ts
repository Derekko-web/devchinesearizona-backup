import { businessCategories } from '@/data/platform-data';
import { getDirectoryBusinesses, getDirectoryCategories } from '@/lib/directory';
import { t } from '@/lib/i18n';
import { namedChineseLanguages } from '@/lib/listing-trust';
import {
  findProfessionBySlug,
  MIN_PROFESSION_LISTINGS,
  professionDefinitions,
  type ProfessionDefinition,
} from '@/lib/professions';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Business, BusinessCategory, Locale } from '@/lib/types';

// Pages with one or two listings read as thin, so they stay out of search.
export const MIN_INDEXABLE_CATEGORY_LISTINGS = 3;
export const MAX_SPONSORED_CATEGORY_SPOTS = 3;
const METRO_DIRECTORY_FETCH_LIMIT = 1000;

export type MetroCategoryCity = {
  city: string;
  slug: string;
  count: number;
};

export type MetroCategorySummary = {
  category: BusinessCategory;
  count: number;
  cities: MetroCategoryCity[];
  indexable: boolean;
};

export type MetroCategoryPageData = {
  summary: MetroCategorySummary;
  listings: Business[];
  otherCategories: MetroCategorySummary[];
};

type Copy = { en: string; zh: string };

const metroLabels: Record<string, Copy> = {
  arizona: { en: 'Phoenix Metro & Arizona', zh: '大鳳凰城與亞利桑那' },
  'los-angeles': { en: 'Greater Los Angeles', zh: '大洛杉磯地區' },
  'sf-bay': { en: 'the SF Bay Area', zh: '舊金山灣區' },
  austin: { en: 'Greater Austin', zh: '大奧斯汀地區' },
};

// `{metro}` is replaced with the site's metro label.
// Headings and intros describe the category, not the people in it: no
// "Chinese-speaking" / 華語 / 華人 claim about every listing, because most
// listings do not record a Chinese spoken language (issue #480). Each business
// page shows the languages on record.
const categoryCopy: Record<string, { heading: Copy; intro: Copy }> = {
  'real-estate': {
    heading: { en: 'Realtors & Real Estate', zh: '房地產經紀' },
    intro: {
      en: 'Real estate agents, mortgage help, and relocation support across {metro}. Each profile shows the languages on record, service area, and how to get in touch.',
      zh: '{metro}的地產經紀、貸款與搬遷協助。每個商家頁面都列出已知的服務語言、服務區域與聯絡方式。',
    },
  },
  dining: {
    heading: { en: 'Chinese Restaurants', zh: '中餐廳與美食' },
    intro: {
      en: 'Chinese restaurants, bakeries, bubble tea, and Asian grocery anchors across {metro}, from regional cooking to everyday takeout. Open a listing for hours, menus, and directions.',
      zh: '{metro}的中餐廳、烘焙坊、珍珠奶茶與亞洲超市，從地方菜系到日常外帶都有。點進商家頁面查看營業時間、菜單與路線。',
    },
  },
  medical: {
    heading: { en: 'Doctors & Clinics', zh: '醫師與診所' },
    intro: {
      en: 'Primary care, specialists, urgent care, pharmacies, and family health services across {metro}. Each profile shows the languages on record; confirm languages, insurance, and appointments directly with each office.',
      zh: '{metro}的家庭醫師、專科、急診、藥局與家庭健康服務。每個商家頁面列出已知的服務語言；請直接向診所確認語言、保險與預約細節。',
    },
  },
  'legal-finance': {
    heading: { en: 'Lawyers, Accountants & Insurance', zh: '律師、會計與保險' },
    intro: {
      en: 'Immigration, tax, business setup, insurance, and financial planning help across {metro}. Compare providers and check each profile for languages and contact details.',
      zh: '{metro}的移民、報稅、公司設立、保險與理財服務。比較各家服務，並在商家頁面確認語言與聯絡方式。',
    },
  },
  education: {
    heading: { en: 'Schools & Tutoring', zh: '學校與補習' },
    intro: {
      en: 'Chinese language schools, tutoring, test prep, and enrichment programs for families across {metro}.',
      zh: '{metro}家庭常用的中文學校、課業補習、考試準備與才藝課程。',
    },
  },
  shopping: {
    heading: { en: 'Asian Markets & Shops', zh: '亞洲超市與商店' },
    intro: {
      en: 'Asian supermarkets, bookstores, gift shops, and everyday retail across {metro}.',
      zh: '{metro}的亞洲超市、書店、禮品店與日常零售。',
    },
  },
  'local-services': {
    heading: { en: 'Local Services', zh: '在地服務' },
    intro: {
      en: 'Shipping, travel, printing, auto, and practical neighborhood services across {metro}.',
      zh: '{metro}的寄件、旅遊、印刷、汽車與日常社區服務。',
    },
  },
  'home-services': {
    heading: { en: 'Home Services', zh: '居家維修' },
    intro: {
      en: 'HVAC, plumbing, electrical, and move-in repair help across {metro}.',
      zh: '{metro}的冷暖氣、水電與入住前維修服務。',
    },
  },
  moving: {
    heading: { en: 'Movers', zh: '搬家服務' },
    intro: {
      en: 'Movers, settling-in help, and newcomer logistics across {metro}.',
      zh: '{metro}的搬家公司、安家協助與新移民生活安排。',
    },
  },
  'beauty-wellness': {
    heading: { en: 'Beauty & Wellness', zh: '美容養生' },
    intro: {
      en: 'Salons, massage, skincare, and personal wellness services across {metro}.',
      zh: '{metro}的髮廊、按摩、保養與個人養生服務。',
    },
  },
  'faith-community': {
    heading: { en: 'Chinese Churches & Temples', zh: '華人教會與寺廟' },
    intro: {
      en: 'Chinese churches, temples, fellowships, and community groups across {metro}.',
      zh: '{metro}的華人教會、寺廟、團契與社群組織。',
    },
  },
  travel: {
    heading: { en: 'Travel Services', zh: '旅遊服務' },
    intro: {
      en: 'Flights, ticketing, and family travel help across {metro}.',
      zh: '{metro}的機票、票務與家庭旅遊協助。',
    },
  },
  jobs: {
    heading: { en: 'Chinese Community Jobs & Careers', zh: '華人工作與職涯' },
    intro: {
      en: 'Career support, resume help, and hiring resources across {metro}.',
      zh: '{metro}的職涯支援、履歷協助與求職資源。',
    },
  },
};

// A page may say "Chinese-speaking" only when enough of its own listings record
// a Chinese spoken language; then those listings get their own section and the
// title and description may say so. Below this, the plain wording stays (#480).
export const MIN_CHINESE_SPEAKING_LISTINGS = 3;

// What the Chinese-speaking listings in a category are, for the section heading
// and the title. Falls back to the category heading.
const chineseSpeakingNouns: Record<string, Copy> = {
  'real-estate': { en: 'Realtors', zh: '房地產經紀' },
  dining: { en: 'Restaurants', zh: '餐廳' },
  medical: { en: 'Doctors & Clinics', zh: '醫師與診所' },
  'legal-finance': { en: 'Lawyers, Accountants & Insurance', zh: '律師、會計與保險' },
  education: { en: 'Schools & Tutors', zh: '學校與補習' },
  shopping: { en: 'Shops & Markets', zh: '商店與超市' },
  'faith-community': { en: 'Churches & Temples', zh: '教會與寺廟' },
  jobs: { en: 'Career Services', zh: '職涯服務' },
};

function pick(locale: Locale, copy: Copy): string {
  return locale === 'zh' ? copy.zh : copy.en;
}

// Same shape as the city scope on directory ad campaigns, so "Monterey Park" -> "monterey-park".
export function slugifyCity(city: string): string {
  return city
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function metroCategoryPath(categorySlug: string): string {
  return `/business/category/${categorySlug}`;
}

export function cityCategoryPath(city: string, categorySlug: string): string {
  return `/business/${slugifyCity(city)}/${categorySlug}`;
}

export function isIndexableListingCount(count: number): boolean {
  return count >= MIN_INDEXABLE_CATEGORY_LISTINGS;
}

export function countListingsByCategory(businesses: Pick<Business, 'categorySlug'>[]): Record<string, number> {
  return businesses.reduce<Record<string, number>>((counts, business) => {
    counts[business.categorySlug] = (counts[business.categorySlug] ?? 0) + 1;
    return counts;
  }, {});
}

// Categories with enough public listings to be linked from tiles, the footer
// and filters (#562): the same threshold as an indexable category page.
export function linkableCategorySlugs(businesses: Pick<Business, 'categorySlug'>[]): string[] {
  const counts = countListingsByCategory(businesses);
  return Object.keys(counts).filter((slug) => isIndexableListingCount(counts[slug]));
}

export async function getLinkableCategorySlugs(site: SiteProfile = defaultSiteProfile): Promise<string[]> {
  if (!hasLiveDirectoryData(site) || site.directory.listingSource.state !== 'live') {
    return [];
  }
  return linkableCategorySlugs(await getDirectoryBusinesses({}, { limit: METRO_DIRECTORY_FETCH_LIMIT, site }));
}

export function getMetroLabel(site: SiteProfile, locale: Locale): string {
  const label = metroLabels[site.key];
  if (label) {
    return pick(locale, label);
  }

  return locale === 'zh' ? site.regionNameZh : site.regionName;
}

export function getLocalizedCityName(city: string, site: SiteProfile, locale: Locale): string {
  return locale === 'zh' ? site.directory.cityNamesZh[city] ?? city : city;
}

export function getMetroCategoryHeading(category: BusinessCategory, locale: Locale): string {
  const copy = categoryCopy[category.slug];
  if (copy) {
    return pick(locale, copy.heading);
  }

  return t(category.name, locale);
}

export function getMetroCategoryIntro(category: BusinessCategory, site: SiteProfile, locale: Locale): string {
  const template = categoryCopy[category.slug]?.intro;
  if (!template) {
    return t(category.description, locale);
  }

  return pick(locale, template).replace('{metro}', getMetroLabel(site, locale));
}

// Same intro as the metro-wide page, about one city: "...across Mesa, AZ."
export function getCityCategoryIntro(
  category: BusinessCategory,
  cityLabel: string,
  site: SiteProfile,
  locale: Locale
): string {
  const template = categoryCopy[category.slug]?.intro;
  if (!template) {
    return t(category.description, locale);
  }

  const place = locale === 'en' && site.stateCode ? `${cityLabel}, ${site.stateCode}` : cityLabel;
  return pick(locale, template).replace('{metro}', place);
}

// "3 listings in Mesa" / "梅薩共 3 筆商家"
export function formatCityListingCountLine(count: number, cityLabel: string, locale: Locale): string {
  if (locale === 'zh') {
    return `${cityLabel}共 ${count} 筆商家`;
  }

  return `${count} ${count === 1 ? 'listing' : 'listings'} in ${cityLabel}`;
}

export function getChineseSpeakingNoun(category: BusinessCategory, locale: Locale): string {
  const noun = chineseSpeakingNouns[category.slug];
  return noun ? pick(locale, noun) : getMetroCategoryHeading(category, locale);
}

export function splitChineseSpeakingListings(listings: Business[]): {
  chineseSpeaking: Business[];
  others: Business[];
} {
  // A generic Chinese tag can originate from an advertisement (#534).
  // Keep those pages discoverable without adding a spoken-language claim.
  const chineseSpeaking: Business[] = [];
  const others: Business[] = [];
  for (const listing of listings) {
    const group = namedChineseLanguages(listing.languages).length ? chineseSpeaking : others;
    group.push(listing);
  }
  return { chineseSpeaking, others };
}

// Chinese-speaking listings first, then the rest, each in their own order: the
// order a grouped list shows in, so paging keeps them first (#619).
export function orderChineseSpeakingFirst(listings: Business[]): Business[] {
  const { chineseSpeaking, others } = splitChineseSpeakingListings(listings);
  return [...chineseSpeaking, ...others];
}

export function countChineseSpeakingListings(listings: Business[]): number {
  return splitChineseSpeakingListings(listings).chineseSpeaking.length;
}

export function hasChineseSpeakingSection(listings: Business[]): boolean {
  return countChineseSpeakingListings(listings) >= MIN_CHINESE_SPEAKING_LISTINGS;
}

// True when every listing records a Chinese spoken language. Only then may a
// profession page's H1 and title say "Chinese-speaking" about the whole list;
// a mixed list keeps the plain name and its own Chinese-speaking section (#614).
export function allListingsChineseSpeaking(listings: Business[]): boolean {
  return listings.length > 0 && countChineseSpeakingListings(listings) === listings.length;
}

// "Chinese-speaking doctors & clinics (5)" / 「會說中文的醫師與診所（5）」
export function formatChineseSpeakingHeading(category: BusinessCategory, count: number, locale: Locale): string {
  const noun = getChineseSpeakingNoun(category, locale);
  return locale === 'zh' ? `會說中文的${noun}（${count}）` : `Chinese-speaking ${noun.toLowerCase()} (${count})`;
}

export function formatOtherListingsHeading(count: number, locale: Locale): string {
  return locale === 'zh' ? `其他商家（${count}）` : `Other listings (${count})`;
}

// "5 of them are Chinese-speaking." / 「其中 5 家提供中文服務。」
export function formatChineseSpeakingCountLine(count: number, locale: Locale): string {
  return locale === 'zh' ? `其中 ${count} 家提供中文服務。` : `${count} of them are Chinese-speaking.`;
}

type CategoryTitleOptions = {
  // Every listing on the page records a Chinese spoken language.
  chineseSpeaking?: boolean;
  // How many do, when that is 3+ and more than half but not all.
  chineseSpeakingCount?: number;
};

// What a category or city title may say about its listings (#627):
// - every listing records a Chinese spoken language: "Chinese-Speaking Doctors & Clinics";
// - 3+ and more than half do: the true count, "35 Chinese-Speaking Doctors & Clinics";
// - otherwise the plain title.
// Counted from the listings the page shows, so the number is never stale.
export function getChineseSpeakingTitleOptions(listings: Business[]): CategoryTitleOptions {
  const count = countChineseSpeakingListings(listings);
  if (count < MIN_CHINESE_SPEAKING_LISTINGS) {
    return {};
  }
  if (count === listings.length) {
    return { chineseSpeaking: true };
  }
  return count * 2 > listings.length ? { chineseSpeakingCount: count } : {};
}

// "35 Chinese-Speaking Doctors & Clinics in Mesa, AZ" / 「梅薩醫師與診所・35 家中文服務」
function formatCountedChineseSpeakingTitle(
  category: BusinessCategory,
  count: number,
  enPlace: string,
  zhPlace: string,
  locale: Locale
): string {
  return locale === 'zh'
    ? `${zhPlace}${getMetroCategoryHeading(category, locale)}・${count} 家中文服務`
    : `${count} Chinese-Speaking ${getChineseSpeakingNoun(category, locale)} in ${enPlace}`;
}

export function getMetroCategoryTitle(
  category: BusinessCategory,
  site: SiteProfile,
  locale: Locale,
  options: CategoryTitleOptions = {}
): string {
  const metro = getMetroLabel(site, locale);
  if (options.chineseSpeaking) {
    const noun = getChineseSpeakingNoun(category, locale);
    return locale === 'zh' ? `${metro}${noun}・中文服務` : `Chinese-Speaking ${noun} in ${metro}`;
  }
  if (options.chineseSpeakingCount) {
    return formatCountedChineseSpeakingTitle(category, options.chineseSpeakingCount, metro, metro, locale);
  }

  const heading = getMetroCategoryHeading(category, locale);
  return locale === 'zh' ? `${metro}${heading}` : `${heading} in ${metro}`;
}

export function getCityCategoryTitle(
  category: BusinessCategory,
  cityLabel: string,
  site: SiteProfile,
  locale: Locale,
  options: CategoryTitleOptions = {}
): string {
  const place = locale === 'en' && site.stateCode ? `${cityLabel}, ${site.stateCode}` : cityLabel;
  if (options.chineseSpeaking) {
    const noun = getChineseSpeakingNoun(category, locale);
    return locale === 'zh' ? `${cityLabel}${noun}・中文服務` : `Chinese-Speaking ${noun} in ${place}`;
  }
  if (options.chineseSpeakingCount) {
    return formatCountedChineseSpeakingTitle(category, options.chineseSpeakingCount, place, cityLabel, locale);
  }

  const heading = getMetroCategoryHeading(category, locale);
  return locale === 'zh' ? `${cityLabel}${heading}` : `${heading} in ${place}`;
}

export function formatListingCountLine(summary: MetroCategorySummary, locale: Locale): string {
  const cityCount = summary.cities.length;
  if (locale === 'zh') {
    return `共 ${summary.count} 筆商家，分布於 ${cityCount} 個城市`;
  }

  const listingWord = summary.count === 1 ? 'listing' : 'listings';
  const cityWord = cityCount === 1 ? 'city' : 'cities';
  return `${summary.count} ${listingWord} across ${cityCount} ${cityWord}`;
}

// A category gets a metro page when the site offers it or when listings already use it.
export function summarizeMetroCategories(
  businesses: Business[],
  categories: BusinessCategory[],
  site: SiteProfile
): MetroCategorySummary[] {
  const businessesByCategory = new Map<string, Business[]>();
  for (const business of businesses) {
    const group = businessesByCategory.get(business.categorySlug) ?? [];
    group.push(business);
    businessesByCategory.set(business.categorySlug, group);
  }

  return categories
    .filter(
      (category) =>
        site.directory.categorySlugs.includes(category.slug) || businessesByCategory.has(category.slug)
    )
    .map((category) => {
      const listings = businessesByCategory.get(category.slug) ?? [];
      const cityCounts = new Map<string, MetroCategoryCity>();
      for (const business of listings) {
        const slug = slugifyCity(business.city);
        if (!slug) {
          continue;
        }
        const existing = cityCounts.get(slug);
        if (existing) {
          existing.count += 1;
        } else {
          cityCounts.set(slug, { city: business.city.trim(), slug, count: 1 });
        }
      }
      const cities = Array.from(cityCounts.values()).sort(
        (left, right) => right.count - left.count || left.city.localeCompare(right.city)
      );

      return {
        category,
        count: listings.length,
        cities,
        indexable: isIndexableListingCount(listings.length),
      };
    });
}

export function findMetroCategoryCity(
  summary: MetroCategorySummary,
  citySegment: string
): MetroCategoryCity | undefined {
  const slug = slugifyCity(decodeSegment(citySegment));
  return summary.cities.find((city) => city.slug === slug);
}

// Sponsored listings get the labeled spots at the top; everything else stays in the organic list.
// Businesses that bought the sponsored category plan (#408) are seated first, since
// the plan is sold as one of these spots; other sponsored listings fill what is left.
export function splitSponsoredListings(
  listings: Business[],
  maxSpots = MAX_SPONSORED_CATEGORY_SPOTS
): { sponsored: Business[]; organic: Business[] } {
  const candidates = listings.filter((business) => business.sponsored);
  const planHolders = candidates.filter((business) =>
    business.paidPlans?.includes('sponsored-category')
  );
  const others = candidates.filter(
    (business) => !business.paidPlans?.includes('sponsored-category')
  );
  const sponsored = [...planHolders, ...others].slice(0, maxSpots);
  const sponsoredIds = new Set(sponsored.map((business) => business.id));

  return {
    sponsored,
    organic: listings.filter((business) => !sponsoredIds.has(business.id)),
  };
}

async function getSiteMetroCategories(site: SiteProfile): Promise<BusinessCategory[]> {
  const categories = await getDirectoryCategories(site);
  const known = new Set(categories.map((category) => category.slug));
  // Keep configured categories reachable even if the live category table is missing one.
  const configuredFallbacks = businessCategories.filter(
    (category) => site.directory.categorySlugs.includes(category.slug) && !known.has(category.slug)
  );

  return [...categories, ...configuredFallbacks];
}

async function loadMetroDirectory(site: SiteProfile) {
  const [categories, businesses] = await Promise.all([
    getSiteMetroCategories(site),
    getDirectoryBusinesses(
      { sort: 'featured' },
      { site, limit: METRO_DIRECTORY_FETCH_LIMIT, usePaidPromotion: true }
    ),
  ]);

  return {
    businesses,
    summaries: summarizeMetroCategories(businesses, categories, site),
  };
}

export async function getMetroCategorySummaries(
  site: SiteProfile = defaultSiteProfile,
  businesses?: Business[]
): Promise<MetroCategorySummary[]> {
  if (!hasLiveDirectoryData(site)) {
    return [];
  }

  if (businesses) {
    return summarizeMetroCategories(businesses, await getSiteMetroCategories(site), site);
  }

  return (await loadMetroDirectory(site)).summaries;
}

export async function getMetroCategoryPageData(
  categorySlug: string,
  site: SiteProfile = defaultSiteProfile
): Promise<MetroCategoryPageData | null> {
  if (!hasLiveDirectoryData(site)) {
    return null;
  }

  const { businesses, summaries } = await loadMetroDirectory(site);
  const summary = summaries.find((item) => item.category.slug === categorySlug);
  // No "0 listings in 0 cities" page (#562): an empty category answers 404.
  if (!summary || summary.count === 0) {
    return null;
  }

  return {
    summary,
    listings: businesses.filter((business) => business.categorySlug === categorySlug),
    otherCategories: summaries.filter((item) => item.category.slug !== categorySlug && item.count > 0),
  };
}

// Profession pages (#533): one profession across the metro, e.g. dentists.

export type ProfessionSummary = {
  definition: ProfessionDefinition;
  count: number;
  chineseSpeakingCount: number;
};

export type ProfessionPageData = {
  definition: ProfessionDefinition;
  category: BusinessCategory;
  listings: Business[];
};

// Professions with enough listings for a page; fewer are not built, linked or in the sitemap.
export function summarizeBuildableProfessions(businesses: Business[]): ProfessionSummary[] {
  return professionDefinitions
    .map((definition) => {
      const listings = businesses.filter((business) => business.profession === definition.value);
      return {
        definition,
        count: listings.length,
        chineseSpeakingCount: countChineseSpeakingListings(listings),
      };
    })
    .filter((summary) => summary.count >= MIN_PROFESSION_LISTINGS);
}

export async function getBuildableProfessions(
  site: SiteProfile = defaultSiteProfile,
  businesses?: Business[]
): Promise<ProfessionSummary[]> {
  if (!hasLiveDirectoryData(site)) {
    return [];
  }

  return summarizeBuildableProfessions(businesses ?? (await loadMetroDirectory(site)).businesses);
}

export async function getProfessionPageData(
  categorySlug: string,
  professionSlug: string,
  site: SiteProfile = defaultSiteProfile
): Promise<ProfessionPageData | null> {
  const definition = findProfessionBySlug(categorySlug, professionSlug);
  if (!definition || !hasLiveDirectoryData(site)) {
    return null;
  }

  const { businesses, summaries } = await loadMetroDirectory(site);
  const listings = businesses.filter((business) => business.profession === definition.value);
  if (listings.length < MIN_PROFESSION_LISTINGS) {
    return null;
  }

  const category =
    summaries.find((summary) => summary.category.slug === definition.category)?.category ??
    businessCategories.find((item) => item.slug === definition.category);
  return category ? { definition, category, listings } : null;
}

type ProfessionTitleOptions = { chineseSpeaking?: boolean };

// "Chinese-Speaking Dentists in Phoenix Metro & Arizona" / 「大鳳凰城與亞利桑那會說中文的牙醫」;
// callers ask for the Chinese-speaking wording only when every listing records a
// Chinese spoken language (allListingsChineseSpeaking, #614).
export function getProfessionTitle(
  definition: ProfessionDefinition,
  site: SiteProfile,
  locale: Locale,
  options: ProfessionTitleOptions = {}
): string {
  const metro = getMetroLabel(site, locale);
  const label = t(definition.label, locale);
  const chineseSpeaking = options.chineseSpeaking && !definition.omitChineseSpeaking;
  if (locale === 'zh') {
    return chineseSpeaking ? `${metro}會說中文的${label}` : `${metro}${label}`;
  }

  return chineseSpeaking ? `Chinese-Speaking ${label} in ${metro}` : `${label} in ${metro}`;
}

// "Chinese-speaking dentists (4)" / 「會說中文的牙醫（4）」 for the section on a profession page.
export function formatProfessionChineseSpeakingHeading(
  definition: ProfessionDefinition,
  count: number,
  locale: Locale
): string {
  const label = t(definition.label, locale);
  return locale === 'zh' ? `會說中文的${label}（${count}）` : `Chinese-speaking ${label.toLowerCase()} (${count})`;
}

export function getProfessionDescription(
  definition: ProfessionDefinition,
  site: SiteProfile,
  locale: Locale,
  counts: { total: number; chineseSpeaking: number }
): string {
  const metro = getMetroLabel(site, locale);
  const label = t(definition.label, locale);
  const chineseSpeaking = counts.chineseSpeaking >= MIN_CHINESE_SPEAKING_LISTINGS && !definition.omitChineseSpeaking;
  if (locale === 'zh') {
    return chineseSpeaking
      ? `${metro}的${label}：共 ${counts.total} 筆，其中 ${counts.chineseSpeaking} 筆登記可用中文服務（國語、粵語或台語）。比較服務語言、地點與聯絡方式。`
      : `${metro}的${label}：共 ${counts.total} 筆。比較已知的服務語言、地點與聯絡方式。`;
  }

  return chineseSpeaking
    ? `${label} in ${metro}: ${counts.total} listings, ${counts.chineseSpeaking} of them with a Chinese language on record (Mandarin, Cantonese or Taiwanese). Compare languages, locations and how to get in touch.`
    : `${label} in ${metro}: ${counts.total} listings. Compare the languages on record, locations and how to get in touch.`;
}
