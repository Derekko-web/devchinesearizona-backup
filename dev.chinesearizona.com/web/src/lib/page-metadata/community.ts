import { resolveArticleText } from '@/lib/article-localization';
import type { Metadata } from 'next';
import { getNewsArchivePath, getNewsArticlePath, getNewsPath } from '@/lib/arizona-news';
import {
  getArticleBySlugAsync,
  isLegacyArticle,
  resolveArticleArchiveFilters,
  type ArticleArchiveSearchParams,
  getCommunityPostBySlug,
  getEventBySlug,
  isPastEvent,
  getPublicProfileBySlug,
  shouldNoIndexCommunityPost,
} from '@/lib/content';
import { t } from '@/lib/i18n';
import { RadarUnavailableError } from '@/lib/radar-public-cache';
import { buildMetadata } from '@/lib/seo';
import { defaultSiteProfile, hasLiveNewsData, type SiteProfile } from '@/lib/site-config';
import type { CommunityPostType, Locale } from '@/lib/types';

function siteNewsLabel(site: SiteProfile, locale: Locale): string {
  if (site.key === defaultSiteProfile.key) {
    return locale === 'zh' ? '亞利桑那新聞' : 'Arizona News';
  }

  return locale === 'zh' ? `${site.regionNameZh}新聞` : `${site.regionName} News`;
}

function buildNewsArchiveMetadataPath(
  site: SiteProfile,
  searchParams?: ArticleArchiveSearchParams
): string {
  const filters = resolveArticleArchiveFilters(searchParams);
  const params = new URLSearchParams();

  if (filters.bucket === 'legacy') {
    params.set('bucket', 'legacy');
  }
  if (filters.series) {
    params.set('series', filters.series);
  }
  if (filters.sourcePolicy) {
    params.set('sourcePolicy', filters.sourcePolicy);
  }
  if (filters.year) {
    params.set('year', String(filters.year));
  }
  if (filters.month) {
    params.set('month', String(filters.month));
  }
  if (filters.page > 1) {
    params.set('page', String(filters.page));
  }

  return getNewsArchivePath(site, params.toString());
}

export function communityMetadata(locale: Locale, site: SiteProfile = defaultSiteProfile): Metadata {
  if (site.key !== defaultSiteProfile.key) {
    return buildMetadata({
      title:
        locale === 'zh'
          ? `${site.brandName} 社群內容需要本地來源`
          : `${site.brandName} Community Requires Local Sources`,
      description:
        locale === 'zh'
          ? `${site.brandName} 尚未接入城市專屬社群內容，不會回退顯示 ChineseArizona 社群內容。`
          : `${site.brandName} does not have city-specific community content connected yet and will not fall back to ChineseArizona community content.`,
      path: '/community',
      locale,
      site,
      noIndex: true,
    });
  }

  return buildMetadata({
    title: locale === 'zh' ? '社群資源 | ChineseArizona' : 'Community Resources | ChineseArizona',
    description:
      locale === 'zh'
        ? '亞利桑那華人學校、教會、乒乓球俱樂部與社群活動集中在同一個雙語入口。'
        : 'A bilingual guide to Arizona Chinese community schools, churches, ping pong clubs, and events.',
    path: '/community',
    locale,
    site,
  });
}

export function communityRadarMetadata(locale: Locale, site: SiteProfile = defaultSiteProfile): Metadata {
  if (!hasLiveNewsData(site)) {
    return buildMetadata({
      title:
        locale === 'zh'
          ? `${site.brandName} 新聞需要本地來源`
          : `${site.brandName} News Requires Local Sources`,
      description:
        locale === 'zh'
          ? `${site.brandName} 尚未接入城市專屬新聞來源，不會回退顯示 Arizona News。`
          : `${site.brandName} does not have city-specific news sources connected yet and will not fall back to Arizona News.`,
      path: site.news.routePath,
      locale,
      site,
      noIndex: true,
    });
  }

  const newsLabel = siteNewsLabel(site, locale);

  return buildMetadata({
    title: `${newsLabel} | ${site.brandName}`,
    description:
      locale === 'zh'
        ? `${newsLabel}：住房、官方、社群與新店資訊的雙語摘要，附原始來源連結。`
        : `${newsLabel}: bilingual summaries of housing, official, community, and opening news, with links to the original sources.`,
    path: getNewsPath(site),
    locale,
    site,
  });
}

export function communityNewsMetadata(
  locale: Locale,
  searchParams?: ArticleArchiveSearchParams,
  site: SiteProfile = defaultSiteProfile
): Metadata {
  if (!hasLiveNewsData(site)) {
    return buildMetadata({
      title:
        locale === 'zh'
          ? `${site.brandName} 新聞檔案需要本地來源`
          : `${site.brandName} News Archive Requires Local Sources`,
      description:
        locale === 'zh'
          ? `${site.brandName} 尚未接入城市專屬文章資料，不會回退顯示 Arizona News 檔案。`
          : `${site.brandName} does not have city-specific article data connected yet and will not fall back to the Arizona News archive.`,
      path: site.news.archivePath,
      locale,
      site,
      noIndex: true,
    });
  }

  const archiveSearchParams =
    site.key === defaultSiteProfile.key
      ? searchParams
      : {
          ...searchParams,
          bucket: 'current',
        };
  const filters = resolveArticleArchiveFilters(archiveSearchParams);
  const isLegacyBucket = filters.bucket === 'legacy';
  const currentPage = filters.page;
  const newsLabel = siteNewsLabel(site, locale);
  const baseTitle = isLegacyBucket
    ? locale === 'zh'
      ? `${newsLabel} 舊聞檔案 | ${site.brandName}`
      : `${newsLabel} Legacy Archive | ${site.brandName}`
    : locale === 'zh'
      ? `${newsLabel} 檔案 | ${site.brandName}`
      : `${newsLabel} Archive | ${site.brandName}`;
  const title =
    currentPage > 1
      ? locale === 'zh'
        ? `${baseTitle.replace(` | ${site.brandName}`, '')}第 ${currentPage} 頁 | ${site.brandName}`
        : `${baseTitle.replace(` | ${site.brandName}`, '')} Page ${currentPage} | ${site.brandName}`
      : baseTitle;

  return buildMetadata({
    title,
    description:
      isLegacyBucket
        ? locale === 'zh'
          ? '瀏覽歷史社群轉載與舊聞檔案。這些頁面仍可存取，但不作為搜尋收錄主入口。'
          : 'Browse the historical community-wire and legacy archive. These pages remain reachable, but they are no longer primary indexed entry points.'
        : locale === 'zh'
          ? `瀏覽${site.regionNameZh}的來源摘要、系列觀察與編輯內容。`
          : `Browse ${site.regionName} source summaries, recurring series, and published work.`,
    path: buildNewsArchiveMetadataPath(site, archiveSearchParams),
    locale,
    site,
    noIndex: isLegacyBucket,
  });
}

export function eventMetadata(locale: Locale, slug: string): Metadata | null {
  const event = getEventBySlug(slug);
  if (!event) {
    return null;
  }

  return buildMetadata({
    title: `${t(event.title, locale)} | ChineseArizona`,
    description: t(event.excerpt, locale),
    path: `/community/events/${event.slug}`,
    locale,
    image: event.heroImage,
    noIndex: isPastEvent(event),
  });
}

export async function articleMetadata(
  locale: Locale,
  slug: string,
  site: SiteProfile = defaultSiteProfile
): Promise<Metadata | null> {
  if (!hasLiveNewsData(site)) {
    return null;
  }

  let article;
  try {
    article = await getArticleBySlugAsync(slug, site);
  } catch (error) {
    if (!(error instanceof RadarUnavailableError)) throw error;
    return {
      title: locale === 'zh' ? '暫時無法載入此報導' : 'Story temporarily unavailable',
      robots: { index: false },
    };
  }
  if (!article) {
    return null;
  }

  const localizedArticle = await resolveArticleText(article, locale);

  return buildMetadata({
    title: `${localizedArticle.title} | ${site.brandName}`,
    description: localizedArticle.excerpt,
    path: getNewsArticlePath(site, article.slug),
    locale,
    site,
    image: article.heroImage,
    noIndex: isLegacyArticle(article, site),
  });
}

export function communityPostMetadata(
  locale: Locale,
  type: CommunityPostType,
  slug: string
): Metadata | null {
  const post = getCommunityPostBySlug(type, slug);
  if (!post) {
    return null;
  }

  return buildMetadata({
    title: `${t(post.title, locale)} | ChineseArizona`,
    description: t(post.excerpt, locale),
    path: `/community/${type === 'classified' ? 'classifieds' : 'board'}/${post.slug}`,
    locale,
    noIndex: shouldNoIndexCommunityPost(post),
  });
}

export function profileMetadata(locale: Locale, slug: string): Metadata | null {
  const profile = getPublicProfileBySlug(slug);
  if (!profile) {
    return null;
  }

  return buildMetadata({
    title: `${profile.name} | ChineseArizona`,
    description: t(profile.bio, locale),
    path: `/profile/${profile.slug}`,
    locale,
    noIndex: true,
  });
}
