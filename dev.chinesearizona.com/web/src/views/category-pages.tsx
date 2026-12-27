import { Building2, ChevronDown, ChevronRight, MapPin, Search } from 'lucide-react';
import Link from 'next/link';

import { DirectoryView } from '@/components/DirectoryView';
import view from '@/components/DirectoryView.module.css';
import { EmptyState } from '@/components/EmptyState';
import { TrackedLink } from '@/components/TrackedLink';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { advertisePath } from '@/lib/advertise';
import {
  allListingsChineseSpeaking,
  cityCategoryPath,
  countChineseSpeakingListings,
  findMetroCategoryCity,
  getBuildableProfessions,
  formatChineseSpeakingHeading,
  formatListingCountLine,
  formatOtherListingsHeading,
  formatProfessionChineseSpeakingHeading,
  getCityCategoryIntro,
  getCityCategoryTitle,
  getLocalizedCityName,
  getMetroCategoryHeading,
  getMetroCategoryIntro,
  getMetroCategoryPageData,
  getMetroCategoryTitle,
  getProfessionDescription,
  getProfessionPageData,
  getProfessionTitle,
  hasChineseSpeakingSection,
  metroCategoryPath,
  orderChineseSpeakingFirst,
  slugifyCity,
  splitChineseSpeakingListings,
  splitSponsoredListings,
  type MetroCategorySummary,
} from '@/lib/metro-categories';
import { t } from '@/lib/i18n';
import { listingPageHref, paginateListings, type ListingPage } from '@/lib/listing-pages';
import { professionPath } from '@/lib/professions';
import { absoluteUrl } from '@/lib/seo';
import { JsonLd } from '@/lib/schema';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Business, BusinessCategory, Locale } from '@/lib/types';
import {
  buildDirectoryHref,
  DirectoryListingCard,
  sectionContainer,
} from '@/views/site-page-shared';
import styles from './category-pages.module.css';

function DirectorySponsoredDisclosure({ locale }: { locale: Locale }) {
  return (
    <p className="text-xs leading-5 text-slate-500">
      {locale === 'zh'
        ? '贊助排序只會影響目錄列表中的顯示順序，不會改變商家的驗證、編輯或審核狀態。'
        : 'Sponsored placement only affects browse-page ordering and does not change verification, editorial, or review status.'}{' '}
      {!isPublicIntakeOnly() && <Link
        href={`${withLocale(locale, advertisePath)}#sponsored`}
        className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:text-brand-800"
      >
        {locale === 'zh' ? '了解「贊助」的意思' : 'What Sponsored means'}
      </Link>}
    </p>
  );
}

function localeCanonicalPath(locale: Locale, path: string): string {
  return locale === 'zh' ? withLocale('zh', path) : path;
}

function CategorySearchLink({ locale, category, city }: { locale: Locale; category: string; city?: string }) {
  return (
    <Link href={buildDirectoryHref(locale, { category, city })} className={styles.search}>
      <Search aria-hidden="true" size={17} />
      {locale === 'zh' ? '搜尋與篩選' : 'Search & filter'}
    </Link>
  );
}

function CategoryCityFilters({
  locale,
  site,
  summary,
  activeCitySlug,
}: {
  locale: Locale;
  site: SiteProfile;
  summary: MetroCategorySummary;
  activeCitySlug?: string;
}) {
  if (summary.cities.length === 0) {
    return null;
  }

  const chipClassName = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
      active
        ? 'bg-brand-600 text-white shadow-[0_14px_28px_-22px_rgba(187,61,41,0.9)]'
        : 'bg-[#f2e6d9] text-[#5f4b3f] hover:bg-[#ecdbc9] hover:text-brand-700'
    }`;
  const countClassName = (active: boolean) => `text-xs font-medium ${active ? 'text-white' : 'text-[#705e52]'}`;
  const slug = summary.category.slug;
  const allCities = locale === 'zh' ? '全部城市' : 'All cities';
  const filterLabel = locale === 'zh' ? '依城市篩選' : 'Filter by city';
  const activeCity = summary.cities.find((city) => city.slug === activeCitySlug);
  const links = (
    <nav aria-label={filterLabel} className={site.key === 'arizona' ? styles.choices : 'flex flex-wrap gap-2'}>
      <Link
        href={withLocale(locale, metroCategoryPath(slug))}
        aria-current={activeCitySlug ? undefined : 'page'}
        className={chipClassName(!activeCitySlug)}
      >
        {allCities}
        <span className={countClassName(!activeCitySlug)}>{summary.count}</span>
      </Link>
      {summary.cities.map((city) => {
        const active = city.slug === activeCitySlug;
        return (
          <Link
            key={city.slug}
            href={withLocale(locale, cityCategoryPath(city.city, slug))}
            aria-current={active ? 'page' : undefined}
            className={chipClassName(active)}
          >
            {getLocalizedCityName(city.city, site, locale)}
            <span className={countClassName(active)}>{city.count}</span>
          </Link>
        );
      })}
    </nav>
  );

  if (site.key !== 'arizona') return links;

  // Keep the current choice visible without requiring a horizontal swipe. The
  // full list is made of normal, localized links and works without JavaScript.
  return (
    <div className={styles.tools}>
      <details key={`${slug}-${activeCitySlug ?? 'all'}`}>
        <summary>
          <MapPin size={17} aria-hidden="true" />
          <span className="sr-only">{filterLabel} </span>
          {activeCity ? getLocalizedCityName(activeCity.city, site, locale) : allCities}
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        {links}
      </details>
      <CategorySearchLink locale={locale} category={slug} city={activeCity?.city} />
    </div>
  );
}

// Shown only when the page has a sponsored listing; no empty "spot open" pitch (#614).
function SponsoredCategorySpots({
  locale,
  site,
  category,
  sponsored,
  pagePath,
}: {
  locale: Locale;
  site: SiteProfile;
  category: BusinessCategory;
  sponsored: Business[];
  pagePath: string;
}) {
  return (
    <section
      aria-labelledby="sponsored-category-spots"
      className="rounded-[22px] border border-brand-100 bg-[#fff6f0] px-4 py-4 shadow-[0_20px_48px_-42px_rgba(74,49,27,0.45)] sm:px-5"
    >
      <h2 id="sponsored-category-spots" className="flex flex-wrap items-baseline gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">
          {locale === 'zh' ? '贊助' : 'Sponsored'}
        </span>
        <span className="text-xs font-semibold text-[#705e52]" lang={locale === 'zh' ? 'en' : 'zh-Hant'}>
          {locale === 'zh' ? 'Sponsored' : '贊助'}
        </span>
      </h2>
      <div className="mt-4 space-y-4">
        {sponsored.map((business) => (
          <DirectoryListingCard
            key={business.id}
            business={business}
            category={category}
            locale={locale}
            pagePath={pagePath}
            site={site}
            stateCode={site.stateCode}
          />
        ))}
      </div>
      <div className="mt-3">
        <DirectorySponsoredDisclosure locale={locale} />
      </div>
    </section>
  );
}

function CategoryBreadcrumb({
  locale,
  items,
}: {
  locale: Locale;
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav
      aria-label={locale === 'zh' ? '麵包屑' : 'Breadcrumb'}
      className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#776d62]"
    >
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
          {index > 0 ? <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          {item.href ? (
            <Link href={item.href} className="transition-colors hover:text-[#b7282e]">
              {item.label}
            </Link>
          ) : (
            <span className="text-[#2c2722]" aria-current="page">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

// Listings that record a Chinese spoken language first, under their own
// heading, then the rest. Only used when the page has enough of them (#480).
function ChineseSpeakingListingGroups({
  locale,
  site,
  category,
  listings,
  pagePath,
  chineseSpeakingHeading,
  pageItems,
}: {
  locale: Locale;
  site: SiteProfile;
  category: BusinessCategory;
  listings: Business[];
  pagePath: string;
  // Defaults to the category wording; profession pages pass their own.
  chineseSpeakingHeading?: (count: number) => string;
  // On a paged list, the listings on this page. Each group shows only its own
  // listings from this page; its heading still counts the whole group (#619).
  pageItems?: Business[];
}) {
  const { chineseSpeaking, others } = splitChineseSpeakingListings(listings);
  const shown = pageItems ? new Set(pageItems.map((business) => business.id)) : null;
  const groups = [
    {
      key: 'chinese-speaking',
      heading: chineseSpeakingHeading
        ? chineseSpeakingHeading(chineseSpeaking.length)
        : formatChineseSpeakingHeading(category, chineseSpeaking.length, locale),
      items: chineseSpeaking,
    },
    { key: 'other', heading: formatOtherListingsHeading(others.length, locale), items: others },
  ]
    .map((group) => (shown ? { ...group, items: group.items.filter((business) => shown.has(business.id)) } : group))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {groups.map((group) => (
        <div key={group.key} className="space-y-4" data-listing-group={group.key}>
          <h3 className="text-xl font-semibold text-[#2c2722]">{group.heading}</h3>
          {group.items.map((business) => (
            <DirectoryListingCard
              key={business.id}
              business={business}
              category={category}
              locale={locale}
              pagePath={pagePath}
              site={site}
              stateCode={site.stateCode}
            />
          ))}
        </div>
      ))}
    </>
  );
}

// One plain line at the bottom of category, city and profession pages, for owners
// who see their competitors here: no box, no fine print (#619).
function AdvertiseInCategoryLink({ locale }: { locale: Locale }) {
  return (
    <p className="text-sm" data-testid="advertise-in-category">
      <Link
        href={`${withLocale(locale, advertisePath)}?plan=sponsored-category#contact`}
        className="font-semibold text-[#8a6a55] underline decoration-[#d9c8b6] underline-offset-2 transition-colors hover:text-brand-700"
      >
        {locale === 'zh' ? '在這個分類刊登廣告' : 'Advertise in this category'}
      </Link>
    </p>
  );
}

// 「顯示 25-48，共 131 筆」 with 上一頁／下一頁, like search (#619). Page 1 is the
// plain URL; later pages add ?page=N.
function ListingPager({
  locale,
  page,
  basePath,
}: {
  locale: Locale;
  page: ListingPage<Business>;
  basePath: string;
}) {
  if (page.totalPages <= 1) {
    return null;
  }

  const previousHref = page.currentPage > 1 ? listingPageHref(basePath, page.currentPage - 1) : null;
  const nextHref = page.currentPage < page.totalPages ? listingPageHref(basePath, page.currentPage + 1) : null;
  const previousLabel = locale === 'zh' ? '上一頁' : 'Previous page';
  const nextLabel = locale === 'zh' ? '下一頁' : 'Next page';

  return (
    <nav
      aria-label={locale === 'zh' ? '分頁' : 'Pages'}
      data-testid="listing-pager"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm font-semibold text-[#5c493d]">
        {locale === 'zh'
          ? `顯示 ${page.firstNumber}-${page.lastNumber}，共 ${page.total} 筆`
          : `Showing ${page.firstNumber}-${page.lastNumber} of ${page.total}`}
      </p>
      <div className="flex flex-wrap gap-3">
        {previousHref ? (
          <Link
            href={previousHref}
            rel="prev"
            className="inline-flex items-center rounded-[14px] border border-[#d9c8b6] bg-white px-4 py-2 text-sm font-semibold text-[#5c493d] transition-colors hover:border-brand-200 hover:text-brand-700"
          >
            {previousLabel}
          </Link>
        ) : (
          <span className="inline-flex items-center rounded-[14px] border border-[#eadfd4] bg-[#fffaf3] px-4 py-2 text-sm font-semibold text-[#705e52]">
            {previousLabel}
          </span>
        )}
        {nextHref ? (
          <Link
            href={nextHref}
            rel="next"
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
    </nav>
  );
}

export async function MetroCategoryPageView({
  locale,
  category,
  site = defaultSiteProfile,
  page = 1,
}: {
  locale: Locale;
  category: string;
  site?: SiteProfile;
  // From ?page=; 24 listings per page (#619).
  page?: number;
}) {
  const isArizona = site.key === 'arizona';
  const readOnly = isArizona && (isReadOnlyDirectory() || isPublicIntakeOnly());
  if (!hasLiveDirectoryData(site)) {
    return null;
  }

  const data = await getMetroCategoryPageData(category, site);
  if (!data) {
    return null;
  }

  const { summary, listings, otherCategories } = data;
  // Profession pages in this category with enough listings to exist (#533).
  const professionLinks = (await getBuildableProfessions(site)).filter(
    (item) => item.definition.category === summary.category.slug
  );
  const categoryRecord = summary.category;
  const path = metroCategoryPath(categoryRecord.slug);
  const pagePath = withLocale(locale, path);
  const otherLocale: Locale = locale === 'zh' ? 'en' : 'zh';
  const heading = getMetroCategoryHeading(categoryRecord, locale);
  const title = getMetroCategoryTitle(categoryRecord, site, locale);
  const alternateTitle = getMetroCategoryTitle(categoryRecord, site, otherLocale);
  const { sponsored, organic } = splitSponsoredListings(listings);
  const groupChineseSpeaking = hasChineseSpeakingSection(listings);
  // Sponsored spots sit on page 1; the rest is paged, Chinese-speaking first.
  const listingPage = paginateListings(groupChineseSpeaking ? orderChineseSpeakingFirst(organic) : organic, page);
  if (!listingPage) {
    return null;
  }
  const businessesLabel = locale === 'zh' ? '華人商家' : 'Chinese Businesses';
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: locale === 'zh' ? '首頁' : 'Home', item: absoluteUrl(localeCanonicalPath(locale, '/'), site) },
        { '@type': 'ListItem', position: 2, name: businessesLabel, item: absoluteUrl(localeCanonicalPath(locale, '/business'), site) },
        { '@type': 'ListItem', position: 3, name: heading, item: absoluteUrl(localeCanonicalPath(locale, path), site) },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: title,
      numberOfItems: listings.length,
      itemListElement: listings.slice(0, 50).map((business, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: t(business.name, locale),
        url: absoluteUrl(localeCanonicalPath(locale, `/business/${business.slug}`), site),
      })),
    },
  ];

  return (
    <div className={isArizona ? styles.page : 'flex-grow overflow-x-hidden bg-transparent text-[#261b15]'}>
      <JsonLd data={jsonLd} />

      <section className={isArizona ? styles.header : 'bg-[#fcf8f1]'}>
        <div className={isArizona ? 'az-wrap' : 'mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-6 sm:py-8 lg:px-8'}>
          <CategoryBreadcrumb
            locale={locale}
            items={[
              { label: locale === 'zh' ? '首頁' : 'Home', href: withLocale(locale, '/') },
              { label: businessesLabel, href: withLocale(locale, '/business') },
              { label: heading },
            ]}
          />

          <div data-topic={isArizona ? categoryRecord.slug : undefined} className={isArizona ? styles.intro : 'max-w-4xl'}>
            <h1
              aria-label={isArizona ? title : undefined}
              className="text-[2.6rem] font-black leading-[0.95] tracking-tight text-[#2c2019] sm:text-[3.4rem] [font-family:var(--font-display)]"
              style={isArizona ? undefined : { WebkitTextStroke: '0.35px rgba(44, 32, 25, 0.42)' }}
            >
              {isArizona ? heading : title}
            </h1>
            <p className="mt-3 text-lg font-semibold text-[#8d5737]" lang={otherLocale === 'zh' ? 'zh-Hant' : 'en'} title={isArizona ? alternateTitle : undefined}>
              {isArizona ? getMetroCategoryHeading(categoryRecord, otherLocale) : alternateTitle}
            </p>
            <p className="mt-4 max-w-3xl text-base leading-7 text-[#665247]">
              {getMetroCategoryIntro(categoryRecord, site, locale)}
            </p>
            {!isArizona ? <p className="mt-3 text-sm font-semibold text-[#30231c]">{formatListingCountLine(summary, locale)}</p> : null}
          </div>

          <CategoryCityFilters locale={locale} site={site} summary={summary} />
          {professionLinks.length > 0 ? (
            <nav aria-labelledby="category-professions" className="space-y-2" data-testid="category-professions">
              <h2 id="category-professions" className="text-sm font-semibold uppercase tracking-[0.16em] text-[#705e52]">
                {locale === 'zh' ? '依專業瀏覽' : 'Browse by profession'}
              </h2>
              <div className="flex flex-wrap gap-2">
                {professionLinks.map((item) => (
                  <Link
                    key={item.definition.value}
                    href={withLocale(locale, professionPath(item.definition))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e3d3c2] bg-white px-3.5 py-2 text-sm font-semibold text-[#5f4b3f] transition-colors hover:border-brand-200 hover:text-brand-700"
                  >
                    {t(item.definition.label, locale)}
                    <span className="text-xs font-medium text-[#705e52]">{item.count}</span>
                  </Link>
                ))}
              </div>
            </nav>
          ) : null}
        </div>
      </section>

      <section className={isArizona ? `${styles.results} ${view.results}` : 'border-b border-[#dccbbb] bg-[#fcf8f1]'}>
        <div className={isArizona ? 'az-wrap space-y-6 pb-10' : 'mx-auto max-w-7xl space-y-6 px-4 pb-10 sm:px-6 lg:px-8'}>
          {isArizona && (
            <div className={styles.toolbar}>
              <p>{formatListingCountLine(summary, locale)}</p>
              {organic.length > 0 && <DirectoryView locale={locale} />}
            </div>
          )}
          {sponsored.length > 0 && listingPage.currentPage === 1 ? (
            <SponsoredCategorySpots
              locale={locale}
              site={site}
              category={categoryRecord}
              sponsored={sponsored}
              pagePath={pagePath}
            />
          ) : null}

          <div className={isArizona ? `${styles.list} ${view.listings}` : 'space-y-4'}>
            <h2 className={isArizona && !sponsored.length ? 'sr-only' : 'text-2xl font-semibold text-[#2c2722]'}>
              {locale === 'zh' ? `全部${heading}` : `All ${heading}`}
            </h2>
            {organic.length === 0 ? (
              <EmptyState
                title={locale === 'zh' ? '這個分類還在成長中' : 'This category is still growing'}
                description={
                  readOnly
                    ? (locale === 'zh' ? '目前沒有符合條件的商家，請試試附近城市或其他分類。' : 'No listings match yet. Try a nearby city or another category.')
                    : locale === 'zh'
                      ? '目前還沒有公開商家，歡迎提交你信任的在地服務者。'
                      : 'There are no public listings here yet. Submit the providers you trust and help build local coverage.'
                }
              />
            ) : groupChineseSpeaking ? (
              <ChineseSpeakingListingGroups
                locale={locale}
                site={site}
                category={categoryRecord}
                listings={organic}
                pagePath={pagePath}
                pageItems={listingPage.items}
              />
            ) : (
              listingPage.items.map((business) => (
                <DirectoryListingCard
                  key={business.id}
                  business={business}
                  category={categoryRecord}
                  locale={locale}
                  pagePath={pagePath}
                  site={site}
                  stateCode={site.stateCode}
                />
              ))
            )}
          </div>

          <ListingPager locale={locale} page={listingPage} basePath={pagePath} />

          <div className={isArizona ? styles.links : 'flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[#e1d0bd] bg-[#fffaf3] px-4 py-4 text-sm text-[#6d584c]'}>
            {!readOnly && <p>
              {locale === 'zh'
                ? '知道這裡還少了哪家商家？歡迎新增或認領。'
                : 'Know a business that belongs here? Add or claim it.'}
            </p>}
            <div className="flex flex-wrap gap-3">
              <Link
                href={buildDirectoryHref(locale, { category: categoryRecord.slug })}
                className="inline-flex items-center rounded-[14px] border border-[#d9c8b6] bg-white px-4 py-2 font-semibold text-[#5c493d] transition-colors hover:border-brand-200 hover:text-brand-700"
              >
                {locale === 'zh' ? '依城市與語言篩選' : 'Filter by city and language'}
              </Link>
              {!readOnly && <TrackedLink
                href={withLocale(locale, '/add-business')}
                eventType="claim_click"
                className="inline-flex items-center gap-2 rounded-[14px] bg-brand-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-brand-700"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {locale === 'zh' ? '新增／認領商家' : 'Add or claim a business'}
              </TrackedLink>}
            </div>
          </div>

          {otherCategories.length > 0 ? (
            <nav aria-labelledby="other-categories" className="space-y-3">
              <h2 id="other-categories" className="text-lg font-semibold text-[#2c2722]">
                {locale === 'zh' ? '其他分類' : 'Other categories'}
              </h2>
              <div className="flex flex-wrap gap-2">
                {otherCategories.map((item) => (
                  <Link
                    key={item.category.slug}
                    href={withLocale(locale, metroCategoryPath(item.category.slug))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e3d3c2] bg-white px-3.5 py-2 text-sm font-semibold text-[#5f4b3f] transition-colors hover:border-brand-200 hover:text-brand-700"
                  >
                    {getMetroCategoryHeading(item.category, locale)}
                    <span className="text-xs font-medium text-[#705e52]">{item.count}</span>
                  </Link>
                ))}
              </div>
            </nav>
          ) : null}

          {!readOnly && <AdvertiseInCategoryLink locale={locale} />}
        </div>
      </section>
    </div>
  );
}

export async function CityCategoryPageView({
  locale,
  city,
  category,
  site = defaultSiteProfile,
  page = 1,
}: {
  locale: Locale;
  city: string;
  category: string;
  site?: SiteProfile;
  // From ?page=; 24 listings per page (#619).
  page?: number;
}) {
  const isArizona = site.key === 'arizona';
  const readOnly = isArizona && (isReadOnlyDirectory() || isPublicIntakeOnly());
  if (!hasLiveDirectoryData(site)) {
    return null;
  }

  const data = await getMetroCategoryPageData(category, site);
  if (!data) {
    return null;
  }

  const { summary } = data;
  const categoryRecord = summary.category;
  const resolvedCity = findMetroCategoryCity(summary, city);
  const listings = resolvedCity
    ? data.listings.filter((business) => slugifyCity(business.city) === resolvedCity.slug)
    : [];
  const citySlug = resolvedCity?.slug ?? slugifyCity(city);
  const cityCategoryPagePath = withLocale(locale, `/business/${citySlug}/${categoryRecord.slug}`);
  const cityLabel = resolvedCity ? getLocalizedCityName(resolvedCity.city, site, locale) : city;
  const metroTitle = getMetroCategoryTitle(categoryRecord, site, locale);
  const cityTitle = getCityCategoryTitle(categoryRecord, cityLabel, site, locale);
  const canonicalCityPath = `/business/${citySlug}/${categoryRecord.slug}`;
  const groupChineseSpeaking = hasChineseSpeakingSection(listings);
  const listingPage = paginateListings(groupChineseSpeaking ? orderChineseSpeakingFirst(listings) : listings, page);
  if (!listingPage) {
    return null;
  }
  // The sponsor fine print shows only when something on the page is sponsored (#614).
  const hasSponsoredListing = listingPage.items.some((business) => business.sponsored);
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { name: locale === 'zh' ? '首頁' : 'Home', path: '/' },
        { name: locale === 'zh' ? '華人商家' : 'Chinese Businesses', path: '/business' },
        { name: getMetroCategoryHeading(categoryRecord, locale), path: metroCategoryPath(categoryRecord.slug) },
        { name: cityLabel, path: canonicalCityPath },
      ].map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: absoluteUrl(localeCanonicalPath(locale, item.path), site),
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: cityTitle,
      numberOfItems: listings.length,
      itemListElement: listings.slice(0, 50).map((business, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: t(business.name, locale),
        url: absoluteUrl(localeCanonicalPath(locale, `/business/${business.slug}`), site),
      })),
    },
  ];

  const content = (
    <div className={isArizona ? `${styles.page} ${styles.city} ${view.results} az-wrap` : 'space-y-8 py-12'}>
      <JsonLd data={jsonLd} />
      <div data-topic={isArizona ? categoryRecord.slug : undefined} className={isArizona ? styles.intro : 'max-w-3xl space-y-3'}>
        <CategoryBreadcrumb
          locale={locale}
          items={[
            { label: locale === 'zh' ? '華人商家' : 'Chinese Businesses', href: withLocale(locale, '/business') },
            { label: isArizona ? getMetroCategoryHeading(categoryRecord, locale) : metroTitle, href: withLocale(locale, metroCategoryPath(categoryRecord.slug)) },
            { label: cityLabel },
          ]}
        />
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">{cityTitle}</h1>
        <p className="text-base leading-7 text-slate-600">
          {getCityCategoryIntro(categoryRecord, cityLabel, site, locale)}
        </p>
      </div>

      <CategoryCityFilters locale={locale} site={site} summary={summary} activeCitySlug={resolvedCity?.slug} />

      {isArizona ? <h2 className="sr-only">{locale === 'zh' ? '商家列表' : 'Business listings'}</h2> : null}
      <div className={isArizona ? styles.toolbar : 'rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3'}>
        <div className={isArizona ? undefined : 'text-sm text-slate-600'}>
          {listingPage.totalPages > 1
            ? locale === 'zh'
              ? `顯示 ${listingPage.firstNumber}-${listingPage.lastNumber}，共 ${listings.length} 筆符合這個城市與分類的公開商家。`
              : `Showing ${listingPage.firstNumber}-${listingPage.lastNumber} of ${listings.length} public listings that match this city and category.`
            : locale === 'zh'
              ? `目前顯示 ${listings.length} 筆符合這個城市與分類的公開商家。`
              : `Showing ${listings.length} public listings that match this city and category.`}
        </div>
        {isArizona && listings.length > 0 && <DirectoryView locale={locale} />}
        {hasSponsoredListing ? (
          <div className={isArizona ? styles.disclosure : 'mt-1'}>
            <DirectorySponsoredDisclosure locale={locale} />
          </div>
        ) : null}
      </div>

      {listings.length === 0 ? (
        <EmptyState
          title={locale === 'zh' ? '這個城市頁面還在成長中' : 'This city landing page is still growing'}
          description={
            readOnly
              ? (locale === 'zh' ? '目前沒有符合條件的商家，請試試附近城市或其他分類。' : 'No listings match yet. Try a nearby city or another category.')
              : locale === 'zh'
                ? '目前還沒有公開商家，歡迎提交你信任的在地服務者。'
                : 'There are no public listings here yet. Submit the providers you trust and help build local coverage.'
          }
        />
      ) : groupChineseSpeaking ? (
        <div className={isArizona ? `${styles.list} ${view.listings}` : 'space-y-8'}>
          <ChineseSpeakingListingGroups
            locale={locale}
            site={site}
            category={categoryRecord}
            listings={listings}
            pagePath={cityCategoryPagePath}
            pageItems={listingPage.items}
          />
        </div>
      ) : (
        <div className={isArizona ? `${styles.list} ${view.listings}` : 'space-y-4'}>
          {listingPage.items.map((business) => (
            <DirectoryListingCard
              key={business.id}
              business={business}
              category={categoryRecord}
              locale={locale}
              pagePath={cityCategoryPagePath}
              site={site}
              stateCode={site.stateCode}
            />
          ))}
        </div>
      )}

      <ListingPager locale={locale} page={listingPage} basePath={cityCategoryPagePath} />

      {!readOnly && <AdvertiseInCategoryLink locale={locale} />}
    </div>
  );
  return isArizona ? content : sectionContainer(content);
}

// One profession across the metro, e.g. dentists (#533). Built only with 3+
// listings. With 3+ that record a Chinese spoken language, those get their own
// "Chinese-speaking" section; the H1 says it only when every listing does (#614).
// Same cards, labels and order as the category pages.
export async function ProfessionPageView({
  locale,
  category,
  profession,
  site = defaultSiteProfile,
  page = 1,
}: {
  locale: Locale;
  category: string;
  profession: string;
  site?: SiteProfile;
  // From ?page=; 24 listings per page (#619).
  page?: number;
}) {
  const isArizona = site.key === 'arizona';
  const readOnly = isArizona && (isReadOnlyDirectory() || isPublicIntakeOnly());
  const data = await getProfessionPageData(category, profession, site);
  if (!data) {
    return null;
  }

  const { definition, listings } = data;
  const categoryRecord = data.category;
  const path = professionPath(definition);
  const pagePath = withLocale(locale, path);
  const chineseSpeaking = hasChineseSpeakingSection(listings) && !definition.omitChineseSpeaking;
  // The H1 says "Chinese-speaking" only when it is true of every listing (#614).
  const title = getProfessionTitle(definition, site, locale, {
    chineseSpeaking: chineseSpeaking && allListingsChineseSpeaking(listings),
  });
  const description = getProfessionDescription(definition, site, locale, {
    total: listings.length,
    chineseSpeaking: countChineseSpeakingListings(listings),
  });
  const categoryHeading = getMetroCategoryHeading(categoryRecord, locale);
  const businessesLabel = locale === 'zh' ? '華人商家' : 'Chinese Businesses';
  const { sponsored, organic } = splitSponsoredListings(listings);
  // Sponsored listings sit on page 1; the rest is paged, Chinese-speaking first.
  const listingPage = paginateListings(chineseSpeaking ? orderChineseSpeakingFirst(organic) : organic, page);
  if (!listingPage) {
    return null;
  }
  const showSponsored = sponsored.length > 0 && listingPage.currentPage === 1;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { name: locale === 'zh' ? '首頁' : 'Home', path: '/' },
        { name: businessesLabel, path: '/business' },
        { name: categoryHeading, path: metroCategoryPath(categoryRecord.slug) },
        { name: t(definition.label, locale), path },
      ].map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: absoluteUrl(localeCanonicalPath(locale, item.path), site),
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: title,
      numberOfItems: listings.length,
      itemListElement: listings.slice(0, 50).map((business, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: t(business.name, locale),
        url: absoluteUrl(localeCanonicalPath(locale, `/business/${business.slug}`), site),
      })),
    },
  ];
  const renderCards = (items: Business[]) =>
    items.map((business) => (
      <DirectoryListingCard
        key={business.id}
        business={business}
        category={categoryRecord}
        locale={locale}
        pagePath={pagePath}
        site={site}
        stateCode={site.stateCode}
      />
    ));

  return (
    <div className={isArizona ? styles.page : 'flex-grow overflow-x-hidden bg-transparent text-[#261b15]'} data-profession={definition.value}>
      <JsonLd data={jsonLd} />

      <section className={isArizona ? styles.header : 'bg-[#fcf8f1]'}>
        <div className={isArizona ? 'az-wrap' : 'mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-6 sm:py-8 lg:px-8'}>
          <CategoryBreadcrumb
            locale={locale}
            items={[
              { label: locale === 'zh' ? '首頁' : 'Home', href: withLocale(locale, '/') },
              { label: businessesLabel, href: withLocale(locale, '/business') },
              { label: categoryHeading, href: withLocale(locale, metroCategoryPath(categoryRecord.slug)) },
              { label: t(definition.label, locale) },
            ]}
          />
          <div data-topic={isArizona ? categoryRecord.slug : undefined} className={isArizona ? styles.intro : 'max-w-3xl space-y-3'}>
            <h1 className="text-[2.4rem] font-black leading-[0.95] tracking-tight text-[#2c2019] sm:text-[3.2rem] [font-family:var(--font-display)]">
              {title}
            </h1>
            <p className="text-base leading-7 text-[#665247]">
              {/* The metadata description starts by repeating the profession and metro from the heading. */}
              {isArizona ? description.replace(/^[^:：]+[:：]\s*/, '') : description}
            </p>
            {isArizona ? <CategorySearchLink locale={locale} category={categoryRecord.slug} /> : null}
            {showSponsored ? <DirectorySponsoredDisclosure locale={locale} /> : null}
          </div>
        </div>
      </section>

      <section className={isArizona ? `${styles.results} ${view.results}` : 'border-b border-[#dccbbb] bg-[#fcf8f1]'}>
        <div className={isArizona ? 'az-wrap space-y-6 pb-10' : 'mx-auto max-w-7xl space-y-6 px-4 pb-10 sm:px-6 lg:px-8'}>
          {isArizona && (
            <div className={styles.toolbar}>
              <h2>{locale === 'zh' ? '商家列表' : 'Business listings'}</h2>
              {organic.length > 0 && <DirectoryView locale={locale} />}
            </div>
          )}
          {showSponsored ? <div className={isArizona ? `${styles.list} ${view.listings}` : 'space-y-4'}>{renderCards(sponsored)}</div> : null}
          <div className={isArizona ? `${styles.list} ${view.listings}` : 'space-y-4'}>
            {chineseSpeaking ? (
              <ChineseSpeakingListingGroups
                locale={locale}
                site={site}
                category={categoryRecord}
                listings={organic}
                pagePath={pagePath}
                chineseSpeakingHeading={(count) => formatProfessionChineseSpeakingHeading(definition, count, locale)}
                pageItems={listingPage.items}
              />
            ) : (
              renderCards(listingPage.items)
            )}
          </div>

          <ListingPager locale={locale} page={listingPage} basePath={pagePath} />

          <div className={isArizona ? styles.links : 'flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[#e1d0bd] bg-[#fffaf3] px-4 py-4 text-sm text-[#6d584c]'}>
            {!readOnly && <p>
              {locale === 'zh'
                ? '是這裡的業者，或知道還少了哪一家？歡迎新增或免費認領。'
                : 'Run one of these practices, or know one that is missing? Add or claim it free.'}
            </p>}
            <div className="flex flex-wrap gap-3">
              <Link
                href={withLocale(locale, metroCategoryPath(categoryRecord.slug))}
                className="inline-flex items-center rounded-[14px] border border-[#d9c8b6] bg-white px-4 py-2 font-semibold text-[#5c493d] transition-colors hover:border-brand-200 hover:text-brand-700"
              >
                {locale === 'zh' ? `所有${categoryHeading}` : `All ${categoryHeading}`}
              </Link>
              {!readOnly && <TrackedLink
                href={withLocale(locale, '/add-business')}
                eventType="claim_click"
                className="inline-flex items-center gap-2 rounded-[14px] bg-brand-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-brand-700"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {locale === 'zh' ? '新增／認領商家' : 'Add or claim a business'}
              </TrackedLink>}
            </div>
          </div>

          {!readOnly && <AdvertiseInCategoryLink locale={locale} />}
        </div>
      </section>
    </div>
  );
}
