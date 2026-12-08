import type { Metadata } from 'next';
import { getGuideBySlug } from '@/lib/content';
import { getDiscoverArticleBySlug, getDiscoveryCategory } from '@/lib/discover-arizona';
import { getHiddenArizonaEntryBySlug, getHiddenArizonaEntryPath } from '@/lib/hidden-arizona';
import { resolveLocalizedHiddenArizonaSummaryText } from '@/lib/hidden-arizona-localization';
import { t } from '@/lib/i18n';
import { buildMetadata } from '@/lib/seo';
import type { DiscoveryCategory, HiddenArizonaKind, Locale } from '@/lib/types';

type HiddenArizonaMetadataSearchParams = {
  q?: string;
  kind?: string;
  city?: string;
  tag?: string;
  view?: string;
};

export function relocationMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '搬遷指南 | ChineseArizona' : 'Relocation Guide | ChineseArizona',
    description:
      locale === 'zh'
        ? '整合搬家、MVD、學校、公用事業與醫療資源的新手中心。'
        : 'A newcomer resource center covering moving, MVD, schools, utilities, and healthcare.',
    path: '/relocation-guide',
    locale,
  });
}

// Filtered hub views (kind, city, tag, map, search) stay out of search; the
// hub and the entry pages are what rank.
export function hiddenArizonaMetadata(locale: Locale, searchParams?: HiddenArizonaMetadataSearchParams): Metadata {
  const isFiltered = Boolean(
    searchParams?.q?.trim() || searchParams?.kind || searchParams?.city || searchParams?.tag || searchParams?.view
  );
  return buildMetadata({
    title: locale === 'zh' ? '亞利桑那秘境 | ChineseArizona' : 'Hidden Arizona | ChineseArizona',
    description:
      locale === 'zh'
        ? '授權同步的 Atlas Obscura Arizona 地點、故事、清單與行程探索中心。'
        : 'A bilingual hub for licensed Atlas Obscura Arizona places, stories, lists, and itineraries.',
    path: '/hidden-arizona',
    locale,
    noIndex: isFiltered,
  });
}

export function discoverArizonaMetadata(locale: Locale): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? '探索亞利桑那 | ChineseArizona' : 'Discover Arizona | ChineseArizona',
    description:
      locale === 'zh'
        ? '把 Arizona 旅行內容整理成雙語文章、分類頁與 Hidden Arizona 延伸探索。'
        : 'A bilingual Arizona travel hub with category pages, usable articles, and scenic follow-through.',
    path: '/discover-arizona',
    locale,
  });
}

export function discoverArizonaCategoryMetadata(
  locale: Locale,
  category: DiscoveryCategory
): Metadata | null {
  const categoryRecord = getDiscoveryCategory(category);
  if (!categoryRecord) {
    return null;
  }

  return buildMetadata({
    title: `${t(categoryRecord.title, locale)} | ChineseArizona`,
    description: t(categoryRecord.description, locale),
    path: `/discover-arizona/${category}`,
    locale,
  });
}

export async function discoverArizonaArticleMetadata(
  locale: Locale,
  category: DiscoveryCategory,
  slug: string
): Promise<Metadata | null> {
  const article = await getDiscoverArticleBySlug(slug);
  if (!article || article.primaryCategory !== category || article.queueStatus !== 'published' || !article.embedEnabled) {
    return null;
  }

  return buildMetadata({
    title: `${t(article.title, locale)} | ChineseArizona`,
    description: t(article.excerpt, locale),
    path: `/discover-arizona/${category}/${slug}`,
    locale,
    image: article.heroImageUrl,
  });
}

export function guideMetadata(locale: Locale, slug: string): Metadata | null {
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return null;
  }

  return buildMetadata({
    title: `${t(guide.title, locale)} | ChineseArizona`,
    description: t(guide.excerpt, locale),
    path: `/relocation-guide/${guide.slug}`,
    locale,
    image: guide.heroImage,
  });
}

export async function hiddenArizonaEntryMetadata(
  locale: Locale,
  kind: HiddenArizonaKind,
  slug: string
): Promise<Metadata | null> {
  const entry = getHiddenArizonaEntryBySlug(kind, slug);
  if (!entry) {
    return null;
  }
  const localizedEntry = await resolveLocalizedHiddenArizonaSummaryText(entry, locale);

  return buildMetadata({
    title: `${localizedEntry.title} | ChineseArizona`,
    description: localizedEntry.excerpt,
    path: getHiddenArizonaEntryPath(entry),
    locale,
    image: entry.heroImage ?? undefined,
  });
}
