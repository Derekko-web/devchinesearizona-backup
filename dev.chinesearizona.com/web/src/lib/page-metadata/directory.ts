import type { Metadata } from 'next';
import { advertisePath, getAdvertisePageCopy } from '@/lib/advertise';
import { resolveLocalizedBusinessDetailText } from '@/lib/business-localization';
import { buildBusinessFallbackDescription, buildBusinessSeoTitle } from '@/lib/business-seo';
import { getDirectoryBusinessBySlug, shouldNoIndexDirectoryBusiness } from '@/lib/directory';
import {
  allListingsChineseSpeaking,
  countChineseSpeakingListings,
  findMetroCategoryCity,
  formatChineseSpeakingCountLine,
  formatCityListingCountLine,
  formatListingCountLine,
  getChineseSpeakingTitleOptions,
  getCityCategoryIntro,
  getCityCategoryTitle,
  getLocalizedCityName,
  getMetroCategoryIntro,
  getMetroCategoryPageData,
  getMetroCategoryTitle,
  getProfessionDescription,
  getProfessionPageData,
  getProfessionTitle,
  hasChineseSpeakingSection,
  isIndexableListingCount,
  metroCategoryPath,
  slugifyCity,
  splitSponsoredListings,
} from '@/lib/metro-categories';
import { listingPageCount, listingPageHref } from '@/lib/listing-pages';
import { professionPath } from '@/lib/professions';
import { buildMetadata } from '@/lib/seo';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import { appendSearch } from '@/lib/routing';
import type { Locale } from '@/lib/types';

type DirectoryMetadataSearchParams = {
  q?: string;
  city?: string;
  category?: string;
  language?: string;
  payment?: string;
  minRating?: string;
  sort?: string;
  page?: string;
};

function parseDirectoryPageNumber(value?: string): number {
  if (!value) {
    return 1;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 1 ? Math.floor(parsed) : 1;
}

export function directoryMetadata(
  locale: Locale,
  path = '/business',
  searchParams?: DirectoryMetadataSearchParams,
  site: SiteProfile = defaultSiteProfile
): Metadata {
  if (!hasLiveDirectoryData(site)) {
    return buildMetadata({
      title:
        locale === 'zh'
          ? `${site.brandName} 商家目錄需要本地資料`
          : `${site.brandName} Business Directory Requires Local Data`,
      description:
        locale === 'zh'
          ? `${site.brandName} 尚未接入城市專屬商家資料，不會回退顯示 ChineseArizona 商家。`
          : `${site.brandName} does not have city-specific business data connected yet and will not fall back to ChineseArizona listings.`,
      path,
      locale,
      site,
      noIndex: true,
    });
  }

  const currentPage = parseDirectoryPageNumber(searchParams?.page);
  const hasFilteredQuery = Boolean(
    searchParams?.q?.trim() ||
      searchParams?.city ||
      searchParams?.category ||
      searchParams?.language ||
      searchParams?.payment ||
      searchParams?.minRating ||
      (searchParams?.sort && searchParams.sort !== 'featured')
  );
  const baseTitle = locale === 'zh' ? `華人商家 | ${site.brandName}` : `Chinese Businesses | ${site.brandName}`;
  const title =
    currentPage > 1 && !hasFilteredQuery
      ? locale === 'zh'
        ? `華人商家第 ${currentPage} 頁 | ${site.brandName}`
        : `Chinese Businesses Page ${currentPage} | ${site.brandName}`
      : baseTitle;
  const pathWithPage = currentPage > 1 && !hasFilteredQuery ? appendSearch(path, `page=${currentPage}`) : path;

  return buildMetadata({
    title,
    description:
      locale === 'zh'
        ? `可依城市、分類與語言篩選的${site.regionNameZh}華人商家。`
        : `Chinese businesses in ${site.regionName}, filterable by city, category, and language spoken.`,
    path: pathWithPage,
    locale,
    site,
    // Filtered copies of the directory stay out of search; category landing pages rank instead.
    noIndex: hasFilteredQuery,
  });
}

export function addBusinessMetadata(locale: Locale, site: SiteProfile = defaultSiteProfile): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? `新增或認領商家 | ${site.brandName}` : `Add or Claim a Business | ${site.brandName}`,
    description:
      locale === 'zh'
        ? `用商家主理人帳號送出${site.regionNameZh}商家認領或新商家申請，並進入人工審核流程。`
        : `Use an owner account to submit a ${site.regionName} business claim or new listing request for manual review.`,
    path: '/add-business',
    locale,
    site,
  });
}

export function advertiseMetadata(locale: Locale, site: SiteProfile = defaultSiteProfile): Metadata {
  const page = getAdvertisePageCopy(locale, site);

  return buildMetadata({
    title:
      locale === 'zh'
        ? `廣告合作與價格 | ${site.brandName}`
        : `Advertise with Us: Plans and Prices | ${site.brandName}`,
    description: page.description,
    path: advertisePath,
    locale,
    site,
  });
}

export async function businessMetadata(
  locale: Locale,
  slug: string,
  site: SiteProfile = defaultSiteProfile
): Promise<Metadata | null> {
  if (!hasLiveDirectoryData(site)) {
    return null;
  }

  const business = await getDirectoryBusinessBySlug(slug, { site });
  if (!business) {
    return null;
  }

  const localizedBusinessText = await resolveLocalizedBusinessDetailText(business, locale);

  return buildMetadata({
    title: buildBusinessSeoTitle(business, site, locale),
    description:
      localizedBusinessText.shortDescription.trim() || buildBusinessFallbackDescription(business, site, locale),
    path: `/business/${business.slug}`,
    locale,
    site,
    image: business.heroImage ?? undefined,
    noIndex: shouldNoIndexDirectoryBusiness(business),
  });
}

// Page 2 and later of a category, city or profession list (#619): the page's
// own URL (?page=N) is its canonical, the title says which page, and robots get
// noindex, follow. Search engines follow the links to the listings (each listing
// page is indexed and in the sitemap) while page 1 stays the page that ranks.
function listingPageTitleSuffix(page: number, locale: Locale): string {
  if (page <= 1) {
    return '';
  }

  return locale === 'zh' ? `（第 ${page} 頁）` : ` (Page ${page})`;
}

function withListingPageRobots(metadata: Metadata, page: number): Metadata {
  return page > 1 ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export async function metroCategoryMetadata(
  locale: Locale,
  categorySlug: string,
  site: SiteProfile = defaultSiteProfile,
  page = 1
): Promise<Metadata | null> {
  const data = await getMetroCategoryPageData(categorySlug, site);
  if (!data) {
    return null;
  }
  // Sponsored spots sit on page 1; the rest is paged (MetroCategoryPageView).
  if (page > listingPageCount(splitSponsoredListings(data.listings).organic.length)) {
    return null;
  }

  const { summary, listings } = data;
  // The description counts the Chinese-speaking listings once 3+ record a
  // Chinese spoken language; the title says so for all of them, gives the
  // count when they are more than half, or stays plain (#614, #627).
  const chineseLine = hasChineseSpeakingSection(listings)
    ? ` ${formatChineseSpeakingCountLine(countChineseSpeakingListings(listings), locale)}`
    : '';
  const titleOptions = getChineseSpeakingTitleOptions(listings);
  // Page 2 and later add 「（第 2 頁）」 and stay out of search (#619).
  return withListingPageRobots(
    buildMetadata({
      title: `${getMetroCategoryTitle(summary.category, site, locale, titleOptions)}${listingPageTitleSuffix(
        page,
        locale
      )} | ${site.brandName}`,
      description: `${getMetroCategoryIntro(summary.category, site, locale)} ${formatListingCountLine(summary, locale)}${
        locale === 'zh' ? '。' : '.'
      }${chineseLine}`,
      path: listingPageHref(metroCategoryPath(summary.category.slug), page),
      locale,
      site,
      noIndex: !summary.indexable,
    }),
    page
  );
}

// Profession pages (#533) exist only with 3+ listings; "Chinese-speaking" only with 3+ that record it.
export async function professionMetadata(
  locale: Locale,
  categorySlug: string,
  professionSlug: string,
  site: SiteProfile = defaultSiteProfile,
  page = 1
): Promise<Metadata | null> {
  const data = await getProfessionPageData(categorySlug, professionSlug, site);
  if (!data) {
    return null;
  }
  if (page > listingPageCount(splitSponsoredListings(data.listings).organic.length)) {
    return null;
  }

  const chineseSpeakingCount = countChineseSpeakingListings(data.listings);
  return withListingPageRobots(
    buildMetadata({
      title: `${getProfessionTitle(data.definition, site, locale, {
        chineseSpeaking: allListingsChineseSpeaking(data.listings),
      })}${listingPageTitleSuffix(page, locale)} | ${site.brandName}`,
      description: getProfessionDescription(data.definition, site, locale, {
        total: data.listings.length,
        chineseSpeaking: chineseSpeakingCount,
      }),
      path: listingPageHref(professionPath(data.definition), page),
      locale,
      site,
    }),
    page
  );
}

// City-by-category pages stay out of search until they hold enough listings to stand on their own.
export async function cityCategoryMetadata(
  locale: Locale,
  city: string,
  categorySlug: string,
  site: SiteProfile = defaultSiteProfile,
  page = 1
): Promise<Metadata | null> {
  const data = await getMetroCategoryPageData(categorySlug, site);
  if (!data) {
    return null;
  }

  const { summary } = data;
  const resolvedCity = findMetroCategoryCity(summary, city);
  const cityLabel = resolvedCity ? getLocalizedCityName(resolvedCity.city, site, locale) : city;
  const listingCount = resolvedCity?.count ?? 0;
  const cityListings = resolvedCity
    ? data.listings.filter((business) => slugifyCity(business.city) === resolvedCity.slug)
    : [];
  if (page > listingPageCount(cityListings.length)) {
    return null;
  }
  // Same rule as the metro page, over the listings in this city (#627).
  const chineseLine = hasChineseSpeakingSection(cityListings)
    ? ` ${formatChineseSpeakingCountLine(countChineseSpeakingListings(cityListings), locale)}`
    : '';
  const titleOptions = getChineseSpeakingTitleOptions(cityListings);

  return withListingPageRobots(
    buildMetadata({
      title: `${getCityCategoryTitle(summary.category, cityLabel, site, locale, titleOptions)}${listingPageTitleSuffix(
        page,
        locale
      )} | ${site.brandName}`,
      description: `${getCityCategoryIntro(summary.category, cityLabel, site, locale)} ${formatCityListingCountLine(
        listingCount,
        cityLabel,
        locale
      )}${locale === 'zh' ? '。' : '.'}${chineseLine}`,
      path: listingPageHref(`/business/${resolvedCity?.slug ?? slugifyCity(city)}/${summary.category.slug}`, page),
      locale,
      site,
      noIndex: !isIndexableListingCount(listingCount),
    }),
    page
  );
}
