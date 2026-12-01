import { Building2 } from 'lucide-react';
import Link from 'next/link';

import { DirectoryFilters } from '@/components/DirectoryFilters';
import { TrackedLink } from '@/components/TrackedLink';
import {
  countActiveDirectoryFilters,
  getDirectoryPage,
  getDirectoryFilterOptions,
} from '@/lib/directory';
import { isPaymentFilter, isSpokenLanguage } from '@/lib/business-bilingual';
import { searchCategorySuggestions } from '@/lib/directory-search';
import { t } from '@/lib/i18n';
import { getLocalizedCityName, isIndexableListingCount, metroCategoryPath } from '@/lib/metro-categories';
import { absoluteUrl } from '@/lib/seo';
import { JsonLd } from '@/lib/schema';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Locale, SortOption } from '@/lib/types';
import {
  buildDirectoryHref,
  CityDataUnavailable,
  DirectoryListingCard,
  parsePageNumber,
} from '@/views/site-page-shared';

type DirectorySearchParams = {
  q?: string;
  city?: string;
  category?: string;
  language?: string;
  payment?: string;
  minRating?: string;
  sort?: string;
  page?: string;
};

// No rating or review sorts: the stored numbers are not from reviews on this
// site, so they may not order listings either (issue #457).
const directorySortOptions: SortOption[] = [
  'featured',
  'alphabetical',
  'distance',
  'newest',
];

const DIRECTORY_PAGE_SIZE = 24;

const directoryQuickCategorySlugs = ['dining', 'real-estate', 'medical', 'education', 'local-services'] as const;

function parseDirectorySortOption(value?: string): SortOption {
  if (value && directorySortOptions.includes(value as SortOption)) {
    return value as SortOption;
  }

  return 'featured';
}

export async function DirectoryPageView({
  locale,
  searchParams,
  isHomepage = false,
  site = defaultSiteProfile,
}: {
  locale: Locale;
  searchParams: DirectorySearchParams;
  isHomepage?: boolean;
  site?: SiteProfile;
}) {
  if (!hasLiveDirectoryData(site)) {
    return (
      <div className="flex-grow overflow-x-hidden bg-transparent text-[#261b15]">
        <CityDataUnavailable
          locale={locale}
          title={
            locale === 'zh'
              ? `${site.brandName} 商家目錄尚未接入本地資料`
              : `${site.brandName} directory data is not connected yet`
          }
          description={
            locale === 'zh'
              ? '此城市設定必須先接入自己的商家來源；平台不會回退顯示 ChineseArizona 商家。'
              : 'This city config must connect its own business listing sources first; the platform will not fall back to ChineseArizona listings.'
          }
        />
      </div>
    );
  }

  const requestedPage = parsePageNumber(searchParams.page);
  const filters = {
    q: searchParams.q,
    city: searchParams.city,
    category: searchParams.category,
    language: isSpokenLanguage(searchParams.language) ? searchParams.language : undefined,
    payment: isPaymentFilter(searchParams.payment) ? searchParams.payment : undefined,
    sort: parseDirectorySortOption(searchParams.sort),
  };
  const directoryPagePath = withLocale(locale, '/business');
  const [{ categories, cities, categoryCounts }, directoryPage] = await Promise.all([
    getDirectoryFilterOptions(site),
    getDirectoryPage(filters, requestedPage, DIRECTORY_PAGE_SIZE, { locale, site, usePaidPromotion: true }),
  ]);
  const listings = directoryPage.businesses;
  const activeFilterCount = countActiveDirectoryFilters(filters);
  const categoryBySlug = categories.reduce<Record<string, (typeof categories)[number]>>((accumulator, category) => {
    accumulator[category.slug] = category;
    return accumulator;
  }, {});
  const startListingNumber =
    directoryPage.totalCount === 0 ? 0 : (directoryPage.currentPage - 1) * directoryPage.pageSize + 1;
  const endListingNumber = Math.min(
    directoryPage.currentPage * directoryPage.pageSize,
    directoryPage.totalCount
  );
  const hasListings = directoryPage.totalCount > 0;
  const pageUrl = absoluteUrl(withLocale(locale, '/'), site);
  const directoryUrl = absoluteUrl(withLocale(locale, '/business'), site);
  const homepageJsonLd = isHomepage
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: site.brandName,
          alternateName: [site.brandNameZh, site.regionName],
          url: pageUrl,
          description: locale === 'zh' ? site.description.zh : site.description.en,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: site.brandName,
          alternateName: site.brandNameZh,
          url: pageUrl,
          inLanguage: locale === 'zh' ? 'zh-Hant' : 'en-US',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${directoryUrl}?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
      ]
    : null;
  const headingTitle = isHomepage
    ? site.brandName
    : locale === 'zh'
      ? '華人商家'
      : 'Chinese Businesses';
  const headingDescription = isHomepage
    ? locale === 'zh'
      ? site.description.zh
      : site.description.en
    : null;
  const cityLabels = Object.fromEntries(cities.map((city) => [city, getLocalizedCityName(city, site, locale)]));
  // When nothing matches, point at category pages instead of a dead end (#545):
  // the ones the query names (牙醫 → medical), else the main ones.
  const linkableCategory = (slug: string) =>
    Boolean(categoryBySlug[slug]) && slug !== filters.category && isIndexableListingCount(categoryCounts[slug] ?? 0);
  const queryCategorySlugs = hasListings
    ? []
    : searchCategorySuggestions(filters.q, { cityNamesZh: site.directory.cityNamesZh }).filter(linkableCategory);
  const suggestedCategorySlugs = hasListings
    ? []
    : queryCategorySlugs.length > 0
      ? queryCategorySlugs
      : directoryQuickCategorySlugs.filter(linkableCategory);
  const allCitiesHref = !hasListings && filters.city ? buildDirectoryHref(locale, { ...filters, city: undefined }) : null;
  // Chips and the category filter offer only categories with 3+ public
  // listings (#562); a selected category stays in the filter.
  const hasEnoughListings = (slug: string) => isIndexableListingCount(categoryCounts[slug] ?? 0);
  const filterCategories = categories.filter(
    (category) => hasEnoughListings(category.slug) || category.slug === filters.category
  );
  const quickCategories = directoryQuickCategorySlugs
    .map((slug) => categoryBySlug[slug])
    .filter((category): category is (typeof categories)[number] => Boolean(category) && hasEnoughListings(category.slug));
  const previousPageHref =
    directoryPage.currentPage > 1
      ? buildDirectoryHref(locale, { ...filters, page: directoryPage.currentPage - 1 })
      : null;
  const nextPageHref =
    directoryPage.currentPage < directoryPage.totalPages
      ? buildDirectoryHref(locale, { ...filters, page: directoryPage.currentPage + 1 })
      : null;
  const summaryLine = hasListings
    ? locale === 'zh'
      ? activeFilterCount > 0
        ? `顯示 ${startListingNumber}-${endListingNumber}，共 ${directoryPage.totalCount} 筆`
        : `顯示 ${startListingNumber}-${endListingNumber}，共 ${directoryPage.totalCount} 筆`
      : activeFilterCount > 0
        ? `Showing ${startListingNumber}-${endListingNumber} of ${directoryPage.totalCount}`
        : `Showing ${startListingNumber}-${endListingNumber} of ${directoryPage.totalCount}`
    : locale === 'zh'
      ? activeFilterCount > 0
        ? '目前沒有符合條件的公開商家。'
        : '目前沒有公開商家。'
      : activeFilterCount > 0
        ? 'No public listings match these filters.'
        : 'There are no public listings yet.';
  const renderDirectoryNavigation = () =>
    directoryPage.totalPages > 1 ? (
      <div className="flex flex-wrap gap-3">
        {previousPageHref ? (
          <Link
            href={previousPageHref}
            className="inline-flex items-center rounded-[14px] border border-[#d9c8b6] bg-white px-4 py-2 text-sm font-semibold text-[#5c493d] transition-colors hover:border-brand-200 hover:text-brand-700"
          >
            {locale === 'zh' ? '上一頁' : 'Previous page'}
          </Link>
        ) : (
          <span className="inline-flex items-center rounded-[14px] border border-[#eadfd4] bg-[#fffaf3] px-4 py-2 text-sm font-semibold text-[#c0ab9a]">
            {locale === 'zh' ? '上一頁' : 'Previous page'}
          </span>
        )}
        {nextPageHref ? (
          <Link
            href={nextPageHref}
            className="inline-flex items-center rounded-[14px] bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_18px_36px_-26px_rgba(187,61,41,0.9)] transition-colors hover:bg-brand-700"
          >
            {locale === 'zh' ? '下一頁' : 'Next page'}
          </Link>
        ) : (
          <span className="inline-flex items-center rounded-[14px] border border-brand-100 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-300">
            {locale === 'zh' ? '下一頁' : 'Next page'}
          </span>
        )}
      </div>
    ) : null;

  return (
    <div className="flex-grow overflow-x-hidden bg-transparent text-[#261b15]">
      {homepageJsonLd ? <JsonLd data={homepageJsonLd} /> : null}

      {/* Results first (#600): a short heading, one search box with the filters
          folded behind a button on phones, then the listings. */}
      <section className="border-b border-[#dccbbb] bg-[#fcf8f1]">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <h1
                className="text-[2.4rem] font-black leading-[0.95] tracking-tight text-[#2c2019] sm:text-[3.4rem] lg:text-[4rem] [font-family:var(--font-display)]"
                style={{
                  WebkitTextStroke: '0.35px rgba(44, 32, 25, 0.42)',
                }}
              >
                {headingTitle}
              </h1>
              {headingDescription ? (
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#665247] sm:text-base sm:leading-7">
                  {headingDescription}
                </p>
              ) : null}
            </div>

            <TrackedLink
              href={withLocale(locale, '/add-business')}
              eventType="claim_click"
              className="inline-flex items-center justify-center gap-2 rounded-[14px] bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-[0_20px_40px_-26px_rgba(187,61,41,0.9)] transition-colors hover:bg-brand-700 sm:rounded-[16px] sm:px-5 sm:py-3"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              {locale === 'zh' ? '新增／認領商家' : 'Add or claim a business'}
            </TrackedLink>
          </div>

          <div className="mt-4">
            <DirectoryFilters
              locale={locale}
              categories={filterCategories}
              cities={cities}
              cityLabels={cityLabels}
              values={filters}
            />
          </div>

          {quickCategories.length > 0 ? (
            // One swipeable row on phones, so the chips cost one line, not three.
            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {quickCategories.map((category) => (
                <Link
                  key={category.slug}
                  // Each chip's category has an indexable landing page; send shoppers
                  // (and search engines) there instead of a filtered copy of /business.
                  href={withLocale(locale, metroCategoryPath(category.slug))}
                  className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#f2e6d9] px-3.5 py-1.5 text-sm font-semibold text-[#5f4b3f] transition-colors hover:bg-[#ecdbc9] hover:text-brand-700"
                >
                  {t(category.name, locale)}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="mt-5 space-y-4">
            {/* Count and "no results" come before the listings (#545). */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#30231c]" data-testid="directory-summary">
                  {summaryLine}
                </p>
                {activeFilterCount > 0 ? (
                  <span className="rounded-full bg-[#f2e6d9] px-3 py-1 text-xs font-semibold text-[#7e6a5c]">
                    {locale === 'zh'
                      ? `已套用 ${activeFilterCount} 個篩選`
                      : `${activeFilterCount} active ${activeFilterCount === 1 ? 'filter' : 'filters'}`}
                  </span>
                ) : null}
              </div>
              <div className="hidden lg:block">{renderDirectoryNavigation()}</div>
            </div>

            {listings.length === 0 ? (
              <div
                data-testid="directory-no-results"
                className="rounded-[22px] border border-dashed border-[#d9c8b6] bg-white p-6 text-center shadow-sm sm:p-8"
              >
                <h2 className="text-lg font-semibold text-[#30231c]">
                  {locale === 'zh' ? '目前沒有符合條件的結果' : 'No listings match these filters'}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#6d584c]">
                  {suggestedCategorySlugs.length > 0 || allCitiesHref
                    ? locale === 'zh'
                      ? allCitiesHref
                        ? '試試全部城市，或直接看這些分類：'
                        : '可以直接看這些分類：'
                      : allCitiesHref
                        ? 'Try all cities, or go straight to one of these categories:'
                        : 'Go straight to one of these categories:'
                    : locale === 'zh'
                      ? '可以放寬篩選條件，或直接提交你想看到的商家。'
                      : 'Try broadening your search, or submit the business you wish existed here.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {allCitiesHref ? (
                    <Link
                      href={allCitiesHref}
                      className="inline-flex items-center rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                    >
                      {locale === 'zh' ? '在全部城市搜尋' : 'Search all cities'}
                    </Link>
                  ) : null}
                  {suggestedCategorySlugs.map((slug) => (
                    <Link
                      key={slug}
                      href={withLocale(locale, metroCategoryPath(slug))}
                      className="inline-flex items-center rounded-full bg-[#f2e6d9] px-4 py-2 text-sm font-semibold text-[#5f4b3f] transition-colors hover:bg-[#ecdbc9] hover:text-brand-700"
                    >
                      {t(categoryBySlug[slug].name, locale)}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            {listings.length > 0 ? (
              // Two columns from lg up, so a desktop screen shows twice the listings.
              <div className="grid gap-4 lg:grid-cols-2">
                {listings.map((business) => (
                  <DirectoryListingCard
                    key={business.id}
                    business={business}
                    category={categoryBySlug[business.categorySlug]}
                    locale={locale}
                    pagePath={directoryPagePath}
                    site={site}
                    stateCode={site.stateCode}
                  />
                ))}
              </div>
            ) : null}

            {directoryPage.totalPages > 1 ? (
              <div className="flex justify-end pt-2">{renderDirectoryNavigation()}</div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
