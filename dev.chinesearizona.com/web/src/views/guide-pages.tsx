import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileWarning,
  MapPinned,
  MessageCircle,
  Navigation,
  Newspaper,
  Route,
  ShieldAlert,
  ShieldCheck,
  Store,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { GuideCard } from '@/components/GuideCard';
import { GuideSuggestion } from '@/components/LocalGuideLinks';
import { localEssentialsGuide, quickStops } from '@/data/guides/local-essentials';
import { lunarNewYear2027Guide } from '@/data/guides/lunar-new-year-2027';
import { LocalEssentials } from '@/views/local-essentials';
import { BusinessCard } from '@/components/BusinessCard';
import { HousingListingsSection } from '@/components/HousingListingsSection';
import { TrackedLink } from '@/components/TrackedLink';
import { resolveLocalizedTextList } from '@/lib/article-localization';
import {
  getBusinessCategories,
  getCurrentArticlesAsync,
  getGuideBySlug,
  getGuides,
  getRelatedEvents,
} from '@/lib/content';
import { getDirectoryBusinessBySlug } from '@/lib/directory';
import { getHousingRegionSnapshots } from '@/lib/housing';
import {
  descriptiveImageAlt,
  formatDate,
  formatDateTime,
  formatReadTime,
  guideSectionLabel,
  t,
} from '@/lib/i18n';
import { getLocalizedNewsArticlePath, getLocalizedNewsPath } from '@/lib/arizona-news';
import { isNewsFresh } from '@/lib/news-freshness';
import {
  cityCategoryPath,
  getBuildableProfessions,
  getLocalizedCityName,
  getMetroCategoryHeading,
  getMetroCategorySummaries,
  isIndexableListingCount,
  metroCategoryPath,
  slugifyCity,
} from '@/lib/metro-categories';
import { professionPath } from '@/lib/professions';
import { absoluteUrl } from '@/lib/seo';
import { JsonLd } from '@/lib/schema';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile } from '@/lib/site-config';
import type { Business, BusinessCategory, Event, Guide, Locale } from '@/lib/types';
import { ArticleMetaRow } from '@/views/site-page-shared';
import styles from './reader.module.css';

const topicIcons = {
  moving: Navigation,
  housing: Building2,
  schools: Bookmark,
  transportation: Route,
  utilities: CheckCircle2,
  healthcare: ShieldCheck,
  community: MessageCircle,
  safety: ShieldAlert,
} satisfies Record<Guide['section'], typeof Navigation>;

export async function RelocationGuidePageView({ locale }: { locale: Locale }) {
  const guideList = getGuides();
  const articleList = await getCurrentArticlesAsync(6);
  // Same rule as the homepage: no news block once the newest story is over 30 days old.
  const newsIsFresh = isNewsFresh(articleList.map((article) => article.publishedAt));
  const [localizedArticleText, housingRegions] = await Promise.all([
    resolveLocalizedTextList(
      articleList.flatMap((article) => [article.title, article.excerpt]),
      locale
    ),
    getHousingRegionSnapshots(),
  ]);
  const localizedArticles = articleList.map((article, index) => ({
    article,
    localizedText: {
      title: localizedArticleText[index * 2] ?? article.title.en,
      excerpt: localizedArticleText[index * 2 + 1] ?? article.excerpt.en,
    },
  }));
  const featuredGuide =
    guideList.find((guide) => guide.slug === 'where-tsmc-families-look-first') ?? guideList[0];
  const movingGuide = guideList.find((guide) => guide.slug === 'az-moving-checklist') ?? featuredGuide;
  // Keep the feature separate so each guide appears only once in the library (#624).
  const guideRows = featuredGuide
    ? guideList.filter((guide) => guide.slug !== featuredGuide.slug)
    : guideList;
  const topics = (Object.keys(topicIcons) as Guide['section'][]).filter((topic) =>
    guideRows.some((guide) => guide.section === topic)
  );
  const zh = locale === 'zh';

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <section className={styles.intro}>
          <div>
            <p className={styles.kicker}>{zh ? '大鳳凰城' : 'Greater Phoenix'}</p>
            <h1 className={styles.title}>
              {zh ? '搬遷與新手指南' : 'Relocation and Newcomer Guides'}
            </h1>
            <p className={styles.lede}>
              {zh
                ? '比較生活圈、安排搬家，並查閱學校、醫療與交通資訊。'
                : 'Plan your first month, compare neighborhoods and find schools and healthcare.'}
            </p>
            <div className={styles.guideActions + ' mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-6'}>
              {movingGuide ? (
                <TrackedLink
                  href={withLocale(locale, `/relocation-guide/${movingGuide.slug}`)}
                  eventType="guide_click"
                  className={styles.button}
                >
                  {zh ? '先看 30 天清單' : '30-day checklist'}
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </TrackedLink>
              ) : null}
              <a href="#relocation-guides" className={styles.link}>
                {zh ? '瀏覽全部指南' : 'All guides'}
                <ChevronDown className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className={styles.cover}>
            <Image
              src="/home-neighborhood/relocation-cactus.webp"
              alt={zh ? '夕陽下的亞利桑那沙漠與仙人掌' : 'Saguaro cactus and Arizona mountains at sunset'}
              fill
              loading="eager"
              sizes="(max-width: 767px) 100vw, (max-width: 1280px) 48vw, 584px"
              className="object-cover object-[58%_top]"
            />
          </div>
        </section>

        <section id="relocation-guides" className={styles.divider}>
          <div className="grid items-start gap-9 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-14 xl:gap-20">
            <div className={styles.topics}>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h2 className={styles.heading}>{zh ? '指南庫' : 'Guide library'}</h2>
                <p className="text-sm text-[#615951]">
                  {zh ? `${guideList.length} 份指南` : `${guideList.length} guides`}
                </p>
              </div>
              <nav aria-label={zh ? '依主題瀏覽' : 'Browse by topic'} className={styles.index + ' mt-4'}>
                {topics.map((topic) => {
                  const Icon = topicIcons[topic];
                  return (
                    <a key={topic} href={`#topic-${topic}`}>
                      <Icon aria-hidden="true" />
                      {guideSectionLabel(topic, locale)}
                    </a>
                  );
                })}
                {housingRegions.length > 0 ? (
                  <a href="#housing-map" className={styles.mapLink}>
                    <MapPinned aria-hidden="true" />
                    {zh ? '大鳳凰城地圖' : 'Greater Phoenix map'}
                  </a>
                ) : null}
              </nav>
            </div>

            <div className="min-w-0 space-y-10">
              {featuredGuide ? <GuideCard guide={featuredGuide} locale={locale} /> : null}
              {topics.map((topic) => (
                <div id={`topic-${topic}`} key={topic}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-2xl font-semibold tracking-tight">{guideSectionLabel(topic, locale)}</h3>
                    <a className="flex min-h-11 shrink-0 items-center gap-1 text-[var(--az-jade)] lg:hidden" href="#relocation-guides">
                      <span className="text-sm">{zh ? '主題' : 'Topics'}</span>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="divide-y divide-[#e7e1d8] border-y border-[#e7e1d8]">
                    {guideRows.filter((guide) => guide.section === topic).map((guide) => (
                      <TrackedLink
                        key={guide.slug}
                        href={withLocale(locale, `/relocation-guide/${guide.slug}`)}
                        eventType="guide_click"
                        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-5 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                      >
                        <span className="min-w-0">
                          <span className="block text-base font-semibold leading-snug transition-colors group-hover:text-brand-600 sm:text-lg">
                            {t(guide.title, locale)}
                          </span>
                          <span className="mt-2 hidden text-[0.9375rem] leading-6 text-[#615951] sm:block">
                            {t(guide.excerpt, locale)}
                          </span>
                        </span>
                        <span className="text-sm text-[#615951]">{formatReadTime(guide.readTime, locale)}</span>
                        <ChevronRight className="col-start-2 row-span-2 row-start-1 size-5 text-brand-600 transition-transform motion-safe:group-hover:translate-x-1 sm:col-auto sm:row-auto" aria-hidden="true" />
                      </TrackedLink>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {housingRegions.length > 0 ? (
          <section id="housing-map" className={styles.divider + ' ' + styles.housing}>
            <HousingListingsSection locale={locale} regions={housingRegions} />
          </section>
        ) : null}

        {newsIsFresh ? (
          <section className={styles.divider}>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className={styles.kicker}>{zh ? '延伸閱讀' : 'Related stories'}</p>
                <h2 className={styles.heading + ' mt-2'}>
                  {zh ? '正在影響亞利桑那生活的事' : "What's happening in Arizona"}
                </h2>
              </div>
              <Link href={getLocalizedNewsPath(locale, defaultSiteProfile)} className={styles.link}>
                {zh ? '查看全部新聞' : 'View all news'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-x-8 md:grid-cols-2 xl:grid-cols-3">
              {localizedArticles.map(({ article, localizedText }) => (
                <Link
                  key={article.slug}
                  href={getLocalizedNewsArticlePath(locale, defaultSiteProfile, article.slug)}
                  className="group border-t border-[#e7e1d8] py-6"
                >
                  <ArticleMetaRow article={article} locale={locale} showDate />
                  <h3 className="mt-3 text-xl font-semibold leading-snug group-hover:text-brand-600">
                    {localizedText.title}
                  </h3>
                  <p className="mt-3 text-[0.9375rem] leading-6 text-[#615951]">{localizedText.excerpt}</p>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className={styles.divider}>
          <div className="grid gap-6 md:grid-cols-[1fr_auto_auto] md:items-center md:gap-10">
            <h2 className={styles.heading}>{zh ? '在地生活資源' : 'Local resources'}</h2>
            <Link className={styles.link} href={withLocale(locale, '/business')}>
              <Store className="size-5" aria-hidden="true" />
              {zh ? '尋找在地商家' : 'Find local businesses'}
            </Link>
            <Link className={styles.link} href={withLocale(locale, '/community')}>
              <Newspaper className="size-5" aria-hidden="true" />
              {zh ? '探索社區活動' : 'Explore the community'}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

async function lunarDiningCities(slug: string, events: Event[]) {
  if (slug !== lunarNewYear2027Guide.slug || !events.length) return [];

  // The event calendar remains useful if the optional directory lookup fails.
  const categories = await getMetroCategorySummaries(defaultSiteProfile).catch(() => []);
  const dining = categories.find((item) => item.category.slug === 'dining' && item.indexable);
  const eventCities = new Set(events.map((event) => slugifyCity(event.city)));
  return dining?.cities.filter((city) => eventCities.has(city.slug) && isIndexableListingCount(city.count)) ?? [];
}

export async function GuideDetailPageView({ locale, slug }: { locale: Locale; slug: string }) {
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return null;
  }

  const relatedBusinesses = (
    await Promise.all(guide.relatedBusinessSlugs.map((relatedSlug) => getDirectoryBusinessBySlug(relatedSlug)))
  ).filter((business): business is Business => Boolean(business));
  const relatedEvents = getRelatedEvents(guide.relatedEventSlugs);
  const diningCities = await lunarDiningCities(guide.slug, relatedEvents);
  const housingRegions = guide.section === 'housing' ? await getHousingRegionSnapshots() : [];

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: t(guide.title, locale),
      description: t(guide.excerpt, locale),
      inLanguage: locale === 'zh' ? 'zh-Hant-TW' : 'en',
      url: absoluteUrl(withLocale(locale, `/relocation-guide/${guide.slug}`)),
      datePublished: guide.publishedAt,
      dateModified: guide.updatedAt,
      image: [guide.heroImage.startsWith('/') ? absoluteUrl(guide.heroImage) : guide.heroImage],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: locale === 'zh' ? '首頁' : 'Home', item: absoluteUrl(withLocale(locale, '/')) },
        { '@type': 'ListItem', position: 2, name: locale === 'zh' ? '搬家指南' : 'Relocation Guide', item: absoluteUrl(withLocale(locale, '/relocation-guide')) },
        { '@type': 'ListItem', position: 3, name: t(guide.title, locale), item: absoluteUrl(withLocale(locale, `/relocation-guide/${guide.slug}`)) },
      ],
    },
  ];

  if (slug === localEssentialsGuide.slug) {
    return (
      <>
        <JsonLd data={jsonLd} />
        <div className={styles.page + ' ' + styles.essentials}>{await LocalEssentials({ locale })}</div>
      </>
    );
  }
  const stop = (['dentists', 'schools'] as const).find((key) => quickStops[key].more === `/relocation-guide/${slug}`);
  const quickChecklist = guide.quickChecklist ?? [];
  const detailSections = guide.detailSections ?? [];
  const practicalNotes = guide.practicalNotes ?? [];
  const directoryPrompt = guide.directoryPrompt;
  const directoryCategories = (directoryPrompt?.categorySlugs ?? [])
    .map((categorySlug) => getBusinessCategories().find((category) => category.slug === categorySlug))
    .filter((category): category is BusinessCategory => Boolean(category));
  // Only professions whose page exists (3+ listings) are linked (#533).
  const buildableProfessions = directoryPrompt?.professions?.length ? await getBuildableProfessions() : [];
  const professionLinks = (directoryPrompt?.professions ?? [])
    .map((value) => buildableProfessions.find((item) => item.definition.value === value))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const zh = locale === 'zh';
  const diningHeading = zh ? '活動前後去哪裡吃？' : 'Where to eat before or after an event';
  const contents = [
    ...(quickChecklist.length ? [{ id: 'checklist', label: zh ? '快速清單' : 'Quick checklist' }] : []),
    ...detailSections.map((section, index) => ({ id: `section-${index + 1}`, label: t(section.title, locale) })),
    ...(diningCities.length ? [{ id: 'dining', label: diningHeading }] : []),
    ...(practicalNotes.length ? [{ id: 'notes', label: zh ? '容易踩雷的地方' : 'Common mistakes to avoid' }] : []),
    ...(directoryPrompt ? [{ id: 'professionals', label: zh ? '找專業人士協助' : 'Find a professional' }] : []),
    ...(guide.officialResources.length ? [{ id: 'sources', label: zh ? '參考連結' : 'Reference links' }] : []),
    ...(relatedEvents.length ? [{ id: 'events', label: zh ? '相關活動' : 'Related events' }] : []),
    ...(housingRegions.length ? [{ id: 'housing-map', label: zh ? '大鳳凰城地圖' : 'Greater Phoenix map' }] : []),
    ...(relatedBusinesses.length ? [{ id: 'providers', label: zh ? '相關服務' : 'Related providers' }] : []),
  ];

  return (
    <div className={styles.page}>
      <JsonLd data={jsonLd} />
      <div className={styles.wrap}>
        <section id="guide-top" className={styles.intro}>
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 text-sm font-medium text-[#615951]">
              <Link href={withLocale(locale, '/relocation-guide#relocation-guides')} className={styles.link}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                {zh ? '搬家指南' : 'Relocation guide'}
              </Link>
              <span aria-hidden="true">/</span>
              {guideSectionLabel(guide.section, locale)}
            </div>
            <h1 className={styles.articleTitle}>{t(guide.title, locale)}</h1>
            <p className={styles.lede + ' mt-5'}>{t(guide.excerpt, locale)}</p>
            {stop ? <GuideSuggestion locale={locale} section={stop} /> : null}
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#615951]">
              <span className="inline-flex items-center gap-2">
                <Clock3 className="size-4" aria-hidden="true" />
                {formatReadTime(guide.readTime, locale)}
              </span>
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="size-4" aria-hidden="true" />
                {zh ? '更新於' : 'Updated'} {formatDate(guide.updatedAt, locale)}
              </span>
            </div>
          </div>
          <div className={styles.cover}>
            <Image
              src={guide.heroImage}
              alt={descriptiveImageAlt(t(guide.title, locale), 'guide', locale)}
              fill
              loading="eager"
              sizes="(max-width: 767px) 100vw, (max-width: 1280px) 48vw, 584px"
              className="object-cover"
            />
          </div>
        </section>
        {contents.length > 0 ? (
          <details className="group border-y border-[#e7e1d8]">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold hover:text-brand-600">
              {zh ? '本篇目錄' : 'In this guide'}
              <ChevronDown className="size-5 text-brand-600 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <nav aria-label={zh ? '本篇目錄' : 'In this guide'} className="grid gap-x-8 pb-5 sm:grid-cols-2">
              {contents.map(({ id, label }) => (
                <a key={id} href={`#${id}`} className="flex min-h-11 items-center gap-3 py-2 text-[0.9375rem] text-[#5e5750] hover:text-brand-600">
                  <ArrowRight className="size-4 shrink-0 text-[var(--az-jade)]" aria-hidden="true" />
                  {label}
                </a>
              ))}
            </nav>
          </details>
        ) : null}
        <div className="grid items-start justify-between gap-10 py-8 lg:grid-cols-[minmax(0,46rem)_20rem] lg:py-12">
          <article className="min-w-0">
            <div className="space-y-5 border-b border-[#e7e1d8] pb-8">
              {guide.body.map((paragraph, index) => (
                <p key={`${guide.slug}-intro-${index}`} className="text-base leading-8 text-[#49433d]">
                  {t(paragraph, locale)}
                </p>
              ))}
            </div>

            {quickChecklist.length > 0 ? (
              <section id="checklist" className="border-b border-[#e7e1d8] py-8">
                <h2 className={styles.heading + ' mb-5'}>
                  {zh ? '快速清單' : 'Quick checklist'}
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {quickChecklist.map((item, index) => (
                    <li key={`${guide.slug}-check-${index}`} className="flex gap-3 border-t border-[#e7e1d8] pt-3 text-[0.9375rem] leading-6 text-[#49433d]">
                      <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                        {index + 1}
                      </span>
                      <span>{t(item, locale)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {detailSections.length > 0 ? (
              <div className="divide-y divide-[#e7e1d8]">
                {detailSections.map((section, sectionIndex) => (
                  <section id={`section-${sectionIndex + 1}`} key={`${guide.slug}-section-${sectionIndex}`} className="py-8">
                    <h2 className={styles.heading}>
                      {t(section.title, locale)}
                    </h2>
                    {section.intro ? (
                      <p className="mt-3 max-w-3xl text-base leading-7 text-[#49433d]">{t(section.intro, locale)}</p>
                    ) : null}
                    <ul className="mt-5 space-y-3">
                      {section.bullets.map((bullet, bulletIndex) => (
                        <li key={`${guide.slug}-section-${sectionIndex}-bullet-${bulletIndex}`} className="flex gap-3 text-base leading-8 text-[#49433d]">
                          <CheckCircle2 className="mt-1.5 h-4 w-4 flex-shrink-0 text-brand-700" aria-hidden="true" />
                          <span>{t(bullet, locale)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : null}

            {diningCities.length > 0 ? (
              <section id="dining" className="border-t border-[#e7e1d8] py-8">
                <h2 className={styles.heading}>{diningHeading}</h2>
                <p className="mt-3 text-base leading-7 text-[#49433d]">
                  {zh
                    ? '選擇活動所在的城市，先查餐廳與會場的距離。週末和春節期間，請先致電餐廳確認營業時間及訂位方式。'
                    : 'Choose your event’s city and check the distance from the venue. Call the restaurant to confirm weekend and holiday hours and ask about reservations.'}
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-6">
                  {diningCities.map(({ city, slug: citySlug }) => (
                    <li key={citySlug}>
                      <Link className={styles.link} href={withLocale(locale, cityCategoryPath(city, 'dining'))}>
                        {zh ? `${getLocalizedCityName(city, defaultSiteProfile, locale)}餐廳` : `Dining in ${city}`}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {practicalNotes.length > 0 ? (
              <section id="notes" className="border-y border-[#e7e1d8] py-8">
                <h2 className={styles.heading}>
                  {locale === 'zh' ? '容易踩雷的地方' : 'Common mistakes to avoid'}
                </h2>
                <ul className="mt-5 space-y-3">
                  {practicalNotes.map((note, index) => (
                    <li key={`${guide.slug}-note-${index}`} className="flex gap-3 text-base leading-7 text-[#49433d]">
                      <FileWarning className="mt-1 h-4 w-4 flex-shrink-0 text-brand-700" aria-hidden="true" />
                      <span>{t(note, locale)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {directoryPrompt ? (
              <section id="professionals" className="border-b border-[#e7e1d8] py-8" data-testid="guide-directory-prompt">
                <h2 className={styles.heading}>
                  {locale === 'zh' ? '找專業人士協助' : 'Find a professional'}
                </h2>
                <p className="mt-3 max-w-3xl text-base leading-7 text-[#49433d]">{t(directoryPrompt.note, locale)}</p>
                {professionLinks.length > 0 ? (
                  <ul className="mt-5 flex flex-wrap gap-2" data-testid="guide-profession-links">
                    {professionLinks.map((item) => (
                      <li key={`${guide.slug}-profession-${item.definition.value}`}>
                        <Link
                          href={withLocale(locale, professionPath(item.definition))}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#e7e1d8] bg-white px-3.5 py-2 text-sm font-semibold text-[#292520] transition-colors hover:border-brand-200 hover:text-brand-700"
                        >
                          {t(item.definition.label, locale)}
                          <span className="text-xs font-medium text-[#615951]">{item.count}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {directoryCategories.length > 0 ? (
                  <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                    {directoryCategories.map((category) => (
                      <li key={`${guide.slug}-directory-${category.slug}`} className="border-t border-[#e7e1d8] pt-3">
                        <Link
                          href={withLocale(locale, metroCategoryPath(category.slug))}
                          className="group inline-flex items-center gap-2 text-base font-semibold text-[#292520] hover:text-brand-700"
                        >
                          {getMetroCategoryHeading(category, locale)}
                          <ChevronRight className="h-4 w-4 text-brand-700" aria-hidden="true" />
                        </Link>
                        <Link
                          href={withLocale(locale, `/business?category=${category.slug}`)}
                          className="flex min-h-11 items-center text-sm text-[#615951] hover:text-brand-700"
                        >
                          {locale === 'zh'
                            ? `在商家名錄搜尋「${t(category.name, locale)}」`
                            : `Search ${category.name.en} in the directory`}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}
            <a href="#guide-top" className={styles.link + ' mt-5'}>
              {zh ? '回到頁首' : 'Back to top'}
              <ArrowUp className="size-4" aria-hidden="true" />
            </a>
          </article>

          <aside className="min-w-0">
            {guide.officialResources.length > 0 ? (
              <div id="sources" className="rounded-2xl bg-[var(--az-jade-soft)] p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-[#292520]">
                  {zh ? '參考連結' : 'Reference links'}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#615951]">
                  {zh ? '辦理手續前，請向相關機構確認最新規定。' : 'Check with the organization for current requirements.'}
                </p>
                <ul className="mt-4 divide-y divide-[#e7e1d8]">
                  {guide.officialResources.map((resource) => (
                    <li key={resource.url}>
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-start justify-between gap-3 py-3 text-sm text-[#49433d] hover:text-brand-700"
                      >
                        <span>
                          <span className="block font-semibold text-[#292520] group-hover:text-brand-700">{t(resource.label, locale)}</span>
                          <span className="text-xs text-[#615951]">{resource.source}</span>
                        </span>
                        <ExternalLink className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-700" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {relatedEvents.length > 0 ? (
              <div id="events" className="mt-6 border-b border-[#e7e1d8] pb-6">
                <h2 className="text-lg font-semibold text-[#292520]">
                  {locale === 'zh' ? '相關活動' : 'Related events'}
                </h2>
                <div className="mt-4 divide-y divide-[#e7e1d8]">
                  {relatedEvents.map((event) => (
                    <Link key={event.slug} href={withLocale(locale, `/community/events/${event.slug}`)} className="block py-3 text-sm hover:text-brand-700">
                      <div className="font-semibold text-[#292520]">{t(event.title, locale)}</div>
                      <div className="mt-1 text-[#615951]">{formatDateTime(event.startDate, locale)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        {housingRegions.length > 0 ? (
          <section id="housing-map" className={styles.divider + ' ' + styles.housing}>
            <HousingListingsSection locale={locale} regions={housingRegions} />
          </section>
        ) : null}

        {relatedBusinesses.length > 0 ? (
          <section id="providers" className={styles.divider}>
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
                {locale === 'zh' ? '在地服務' : 'Local providers'}
              </p>
              <h2 className={styles.heading + ' mt-2'}>
                {locale === 'zh' ? '相關服務' : 'Related providers'}
              </h2>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {relatedBusinesses.map((business) => (
                <BusinessCard key={business.id} business={business} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
