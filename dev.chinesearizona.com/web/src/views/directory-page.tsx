import { Building2, ChevronLeft, ChevronRight, SearchX, X } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

import { DirectorySearchMetric } from '@/components/directory/DirectoryMetricsTracker';
import { searchMetric } from '@/lib/directory-metrics';
import { directoryMetricsEnabled } from '@/lib/directory-metrics.server';

import { GuideSuggestion } from '@/components/LocalGuideLinks';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CopySearchLink } from '@/components/CopySearchLink';
import { DirectoryView } from '@/components/DirectoryView';
import view from '@/components/DirectoryView.module.css';
import { DirectoryFilters } from '@/components/DirectoryFilters';
import { TrackedLink } from '@/components/TrackedLink';
import {
  countActiveDirectoryFilters,
  getDirectoryPage,
  getDirectoryFilterOptions,
} from '@/lib/directory';
import { isPaymentFilter, isSpokenLanguage, paymentLabels } from '@/lib/business-bilingual';
import { directorySearchParams, type DirectorySearchParams } from '@/lib/directory-params';
import { arizonaRepairHelp } from '@/lib/arizona-repair-help';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { broadenDirectorySearch, searchCategorySuggestions } from '@/lib/directory-search';
import { languageLabel, t } from '@/lib/i18n';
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
import styles from './directory-page.module.css';

// No rating or review sorts: the stored numbers are not from reviews on this
// site, so they may not order listings either (issue #457).
const directorySortOptions: SortOption[] = [
  'featured',
  'alphabetical',
  'distance',
  'newest',
];

const DIRECTORY_PAGE_SIZE = 24;

function mapOrderSummary(locale: Locale, mapped: number, total: number) {
  if (mapped === 0) {
    return locale === 'zh'
      ? '符合條件的商家都沒有座標，已使用預設排序。'
      : 'These results have no coordinates. Showing the default order.';
  }
  if (mapped === 1) {
    return locale === 'zh'
      ? `共 ${total} 筆結果，只有 1 家有座標，已排在最前面。`
      : total === 1 ? 'This listing has map coordinates.' : `Only 1 of ${total} results has coordinates. It appears first.`;
  }
  return locale === 'zh'
    ? `共 ${total} 筆結果，${mapped} 家有座標。這些商家依照與其平均位置的直線距離由近到遠排列，其餘商家列在後面。`
    : `${mapped} of ${total} results have coordinates. These appear first, ordered by distance from their average location.`;
}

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

  const params = directorySearchParams(searchParams);
  const requestedPage = parsePageNumber(params.page);
  const filters = {
    q: params.q,
    city: params.city,
    category: params.category,
    language: isSpokenLanguage(params.language) ? params.language : undefined,
    payment: isPaymentFilter(params.payment) ? params.payment : undefined,
    sort: parseDirectorySortOption(params.sort),
  };
  const isArizona = site.key === 'arizona';
  const intakeOnly = isArizona && isPublicIntakeOnly();
  const readOnly = intakeOnly || (site.key === 'arizona' && isReadOnlyDirectory());
  const directoryPagePath = withLocale(locale, '/business');
  const [{ categories, cities, categoryCounts, payments, mappedCities }, directoryPage] = await Promise.all([
    getDirectoryFilterOptions(site),
    getDirectoryPage(filters, requestedPage, DIRECTORY_PAGE_SIZE, { locale, site, usePaidPromotion: true }),
  ]);
  const listings = directoryPage.businesses;
  const activeFilterCount = countActiveDirectoryFilters(filters);
  const searchAction = site.key === 'arizona' && !isPublicIntakeOnly() && directoryMetricsEnabled()
    ? searchMetric(requestedPage, Boolean(filters.q), Boolean(filters.city || filters.category || filters.language || filters.payment), directoryPage.totalCount)
    : undefined;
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
  const publicSearchHref = buildDirectoryHref(locale, { ...filters, page: directoryPage.currentPage });
  const sortWithoutCity = filters.sort === 'distance' ? 'featured' : filters.sort;
  const selectedCategory = categories.find((category) => category.slug === filters.category);
  // Keep the other constraints when removing a filter, and start again on
  // the first page. Only distance sorting depends on the selected city.
  const removableFilters = [
    {
      key: 'city',
      label: filters.city && Object.hasOwn(cityLabels, filters.city) ? cityLabels[filters.city] : filters.city,
      href: buildDirectoryHref(locale, { ...filters, city: undefined, sort: sortWithoutCity }),
    },
    {
      key: 'category',
      label: selectedCategory ? t(selectedCategory.name, locale) : filters.category,
      href: buildDirectoryHref(locale, { ...filters, category: undefined }),
    },
    {
      key: 'language',
      label: filters.language && languageLabel(filters.language, locale),
      href: buildDirectoryHref(locale, { ...filters, language: undefined }),
    },
    {
      key: 'payment',
      label: filters.payment && paymentLabels[filters.payment][locale],
      href: buildDirectoryHref(locale, { ...filters, payment: undefined }),
    },
  ].filter((item) => item.label);
  // Never broaden a search silently or fill empty results with unrelated
  // categories. Recovery links change just the constraint they name.
  const context = { cityNamesZh: site.directory.cityNamesZh };
  const { withoutCity, withoutLanguage } = hasListings ? {} : broadenDirectorySearch(filters.q, context);
  const repairHelp = !hasListings && site.key === 'arizona' ? arizonaRepairHelp(filters, context, locale) : [];
  const recoveryLinks = [
    {
      label: locale === 'zh' ? '在全部城市搜尋' : 'Search all cities',
      href: (filters.city || withoutCity) && buildDirectoryHref(locale, {
        ...filters, q: withoutCity ?? filters.q, city: undefined, sort: sortWithoutCity,
      }),
    },
    {
      label: locale === 'zh' ? '不限語言搜尋' : 'Search any language',
      href: (filters.language || withoutLanguage) && buildDirectoryHref(locale, {
        ...filters, q: withoutLanguage ?? filters.q, language: undefined,
      }),
    },
    {
      label: locale === 'zh' ? '清除關鍵字' : 'Clear keyword',
      href: filters.q && buildDirectoryHref(locale, { ...filters, q: undefined }),
    },
  ].filter((link) => link.href);
  const suggestedCategorySlugs = hasListings
    ? []
    : searchCategorySuggestions(filters.q, context).filter((slug) =>
        categoryBySlug[slug] && slug !== filters.category && isIndexableListingCount(categoryCounts[slug] ?? 0)
      );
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
  const summaryLine = locale === 'zh'
    ? hasListings ? `顯示 ${startListingNumber}-${endListingNumber}，共 ${directoryPage.totalCount} 筆` : '共 0 筆'
    : hasListings ? `Showing ${startListingNumber}-${endListingNumber} of ${directoryPage.totalCount}` : '0 results';
  const { currentPage, totalPages } = directoryPage;
  // Keep the compact page control the same width on small screens. The
  // numbered links always preserve the submitted filters, never a draft.
  const firstPage = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const visiblePages = Array.from({ length: Math.min(3, totalPages) }, (_, index) => firstPage + index);
  const previousLabel = locale === 'zh' ? '上一頁' : 'Previous page';
  const nextLabel = locale === 'zh' ? '下一頁' : 'Next page';
  const renderDirectoryNavigation = (position: 'before' | 'after') =>
    totalPages <= 1 ? null : isArizona ? (
      <nav
        className={styles.pages}
        aria-label={locale === 'zh'
          ? position === 'before' ? '商家搜尋結果上方分頁' : '商家搜尋結果下方分頁'
          : position === 'before' ? 'Pages above business results' : 'Pages below business results'}
      >
        {previousPageHref ? (
          <Link href={previousPageHref} rel="prev" aria-label={previousLabel}>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        ) : <span aria-hidden="true"><ChevronLeft size={18} /></span>}
        {visiblePages.map((page) => (
          <Link
            key={page}
            href={buildDirectoryHref(locale, { ...filters, page })}
            aria-current={currentPage === page ? 'page' : undefined}
            aria-label={locale === 'zh' ? `第 ${page} 頁，共 ${totalPages} 頁` : `Page ${page} of ${totalPages}`}
          >
            {page}
          </Link>
        ))}
        {nextPageHref ? (
          <Link href={nextPageHref} rel="next" aria-label={nextLabel}>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ) : <span aria-hidden="true"><ChevronRight size={18} /></span>}
      </nav>
    ) : (
      <div className="flex flex-wrap gap-3">
        {previousPageHref ? (
          <Link
            href={previousPageHref}
            className="inline-flex items-center rounded-[14px] border border-[#d9c8b6] bg-white px-4 py-2 text-sm font-semibold text-[#5c493d] transition-colors hover:border-brand-200 hover:text-brand-700"
          >
            {previousLabel}
          </Link>
        ) : (
          <span className="inline-flex items-center rounded-[14px] border border-[#eadfd4] bg-[#fffaf3] px-4 py-2 text-sm font-semibold text-[#705e52]">
            {previousLabel}
          </span>
        )}
        {nextPageHref ? (
          <Link
            href={nextPageHref}
            className="inline-flex items-center rounded-[14px] bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_18px_36px_-26px_rgba(187,61,41,0.9)] transition-colors hover:bg-brand-700"
          >
            {nextLabel}
          </Link>
        ) : (
          <span className="inline-flex items-center rounded-[14px] border border-brand-100 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-300">
            {nextLabel}
          </span>
        )}
      </div>
    );

  const heading = (
    <div className={isArizona ? styles.masthead : 'min-w-0'}>
      {isArizona && (
        <p className={styles.kicker} lang={locale === 'zh' ? 'en' : 'zh-Hant'}>
          {locale === 'zh' ? 'Arizona business directory' : '亞利桑那華人商家指南'}
        </p>
      )}
      <h1
        className={isArizona ? styles.heading : 'text-[2.4rem] font-black leading-[0.95] tracking-tight text-[#2c2019] sm:text-[3.4rem] lg:text-[4rem] [font-family:var(--font-display)]'}
        style={isArizona ? undefined : { WebkitTextStroke: '0.35px rgba(44, 32, 25, 0.42)' }}
      >
        {headingTitle}
      </h1>
      {headingDescription ? (
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#665247] sm:text-base sm:leading-7">
          {headingDescription}
        </p>
      ) : null}
    </div>
  );
  const listingAction = intakeOnly ? (
    <Link href={withLocale(locale, '/contact?topic=listing')} className={styles.listingAction}>
      <Building2 size={17} aria-hidden="true" />
      {locale === 'zh' ? '推薦商家' : 'Suggest a business'}
    </Link>
  ) : !readOnly ? (
    <TrackedLink
      href={withLocale(locale, '/add-business')}
      eventType="claim_click"
      className={isArizona ? styles.listingAction : 'inline-flex items-center justify-center gap-2 rounded-[14px] bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-[0_20px_40px_-26px_rgba(187,61,41,0.9)] transition-colors hover:bg-brand-700 sm:rounded-[16px] sm:px-5 sm:py-3'}
    >
      <Building2 className="h-4 w-4" aria-hidden="true" />
      {locale === 'zh' ? '新增／認領商家' : 'Add or claim a business'}
    </TrackedLink>
  ) : null;

  return (
    <div className="flex-grow overflow-x-hidden bg-transparent text-[#261b15]">
      {homepageJsonLd ? <JsonLd data={homepageJsonLd} /> : null}
      {searchAction ? (
        <Suspense fallback={null}><DirectorySearchMetric type={searchAction} /></Suspense>
      ) : null}

      {/* Results first (#600): a short heading, one search box with the filters
          folded behind a button on phones, then the listings. */}
      <section className={isArizona ? styles.directory : 'border-b border-[#dccbbb] bg-[#fcf8f1]'}>
        <div className={isArizona ? 'az-wrap pb-8' : 'mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 sm:pt-7 lg:px-8'}>
          {!isArizona ? (
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
              {heading}
              {listingAction}
            </div>
          ) : null}

          <div className={isArizona ? styles.tools : 'mt-4'}>
            <DirectoryFilters
              key={publicSearchHref}
              heading={isArizona ? heading : undefined}
              locale={locale}
              categories={filterCategories}
              cities={cities}
              mappedCities={mappedCities}
              cityLabels={cityLabels}
              payments={payments}
              readOnly={readOnly}
              values={filters}
            />

            {removableFilters.length > 0 ? (
              <div className={isArizona ? styles.applied : 'mt-3 flex flex-wrap gap-2'}>
                {removableFilters.map(({ key, label, href }) => (
                  <Link
                    key={key}
                    href={href}
                    aria-label={locale === 'zh' ? `移除篩選「${label}」` : `Remove ${label} filter`}
                    className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 text-sm font-semibold text-brand-900 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-500"
                  >
                    <span className="truncate">{label}</span>
                    <X className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            ) : !activeFilterCount && quickCategories.length > 0 ? (
              // One swipeable row on phones, so the chips cost one line, not three.
              <div className={isArizona ? styles.shortcuts : '-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0'}>
                {quickCategories.map((category) => (
                  <Link
                    key={category.slug}
                    // Each chip's category has an indexable landing page; send shoppers
                    // (and search engines) there instead of a filtered copy of /business.
                    href={withLocale(locale, metroCategoryPath(category.slug))}
                    className={isArizona ? undefined : 'inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#f2e6d9] px-3.5 py-1.5 text-sm font-semibold text-[#5f4b3f] transition-colors hover:bg-[#ecdbc9] hover:text-brand-700'}
                  >
                    {isArizona ? <CategoryIcon icon={category.icon} className="size-4" /> : null}
                    {t(category.name, locale)}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className={isArizona ? `${styles.results} ${view.results}` : 'mt-5 space-y-4'}>
            {/* Count and "no results" come before the listings (#545). */}
            <div className={isArizona ? styles.toolbar : 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1'}>
              <p className="text-sm font-semibold text-[#30231c]" data-testid="directory-summary" role="status">
                {summaryLine}
              </p>
              {hasListings && activeFilterCount > 0 ? (
                <CopySearchLink key={publicSearchHref} href={publicSearchHref} locale={locale} />
              ) : null}
              {isArizona && hasListings && <DirectoryView locale={locale} />}
              {directoryPage.totalPages > 1 ? (
                <div className="hidden lg:block">{renderDirectoryNavigation('before')}</div>
              ) : null}
            </div>

            {filters.sort === 'distance' && filters.city && hasListings ? (
              <p className="text-sm leading-6 text-[#6d584c]" data-testid="map-order-summary">
                {mapOrderSummary(locale, directoryPage.mappedCount, directoryPage.totalCount)}
              </p>
            ) : null}

            {site.key === 'arizona' && requestedPage === 1 && filters.q && hasListings ? (
              <GuideSuggestion locale={locale} listings={listings} />
            ) : null}

            {!hasListings ? (
              <div
                data-testid="directory-no-results"
                className={isArizona ? styles.empty : 'rounded-[22px] border border-dashed border-[#d9c8b6] bg-white p-5 text-center shadow-sm sm:p-8'}
              >
                {isArizona ? <SearchX className="mx-auto mb-3 size-8 text-brand-600" strokeWidth={1.6} aria-hidden="true" /> : null}
                <h2 className="break-words text-lg font-semibold text-[#30231c]">
                  {locale === 'zh'
                    ? filters.q ? `找不到符合「${filters.q}」的商家` : '目前沒有符合條件的商家'
                    : filters.q ? `No listings match “${filters.q}”` : 'No listings match these filters'}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#6d584c]">
                  {locale === 'zh'
                    ? '試試其他關鍵字，或移除一項篩選條件。'
                    : 'Try a different keyword or remove one filter.'}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {recoveryLinks.map(({ href, label }, index) => href && (
                    <Link
                      key={href}
                      href={href}
                      className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500 ${
                        index === 0
                          ? 'bg-brand-600 text-white hover:bg-brand-700'
                          : 'bg-[#f2e6d9] text-[#5f4b3f] hover:bg-[#ecdbc9] hover:text-brand-700'
                      }`}
                    >
                      {label}
                    </Link>
                  ))}
                  {!recoveryLinks.length && activeFilterCount > 0 ? (
                    <Link
                      href={directoryPagePath}
                      className="inline-flex min-h-11 items-center rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                    >
                      {locale === 'zh' ? '清除篩選' : 'Clear filters'}
                    </Link>
                  ) : null}
                </div>
                {suggestedCategorySlugs.map((slug) => (
                  <Link
                    key={slug}
                    href={withLocale(locale, metroCategoryPath(slug))}
                    className="mt-2 inline-flex min-h-11 items-center px-3 text-sm font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-900"
                  >
                    {locale === 'zh' ? '瀏覽分類「' : 'Browse all '}
                    {t(categoryBySlug[slug].name, locale)}
                    {locale === 'zh' ? '」' : ''}
                  </Link>
                ))}
                {repairHelp.length > 0 ? (
                  <section data-testid="repair-help" className="mt-5 border-t border-[#eadbca] pt-5 text-left">
                    <h3 className="font-semibold text-[#30231c]">
                      {locale === 'zh' ? '亞利桑那州住家修繕資源' : 'Arizona home repair resources'}
                    </h3>
                    <ul className="mt-3 grid gap-3">
                      {repairHelp.map((item) => (
                        <li key={item.href} className="text-sm leading-6 text-[#6d584c]">
                          <a className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-4"
                            href={item.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                            {item.title[locale]}<span aria-hidden="true" className="ml-1">↗</span>
                          </a>
                          <p>{item.detail[locale]}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            ) : null}

            {listings.length > 0 ? (
              // Two columns from lg up, so a desktop screen shows twice the listings.
              <div className={isArizona ? `${styles.listings} ${view.listings}` : 'grid gap-4 lg:grid-cols-2'}>
                {isArizona ? <h2 className="sr-only">{locale === 'zh' ? '商家搜尋結果' : 'Business listings'}</h2> : null}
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
              <div className={isArizona ? 'flex justify-center pt-3' : 'flex justify-end pt-2'}>{renderDirectoryNavigation('after')}</div>
            ) : null}
            {isArizona && listingAction ? (
              <div className="flex flex-wrap items-center justify-center gap-x-3 border-t border-[#e7e1d8] pt-4 text-sm text-[#645d54]">
                <span>{locale === 'zh' ? '找不到您要的商家嗎？' : 'Missing a business?'}</span>
                {listingAction}
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
