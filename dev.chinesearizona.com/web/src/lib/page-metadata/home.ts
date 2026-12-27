import type { Metadata } from 'next';
import { getPublisherPageCopy, type PublisherPageSlug } from '@/lib/publisher-pages';
import { buildMetadata } from '@/lib/seo';
import { defaultSiteProfile, shouldNoIndexSiteProfile, type SiteProfile } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

export function homeMetadata(locale: Locale, site: SiteProfile = defaultSiteProfile): Metadata {
  return buildMetadata({
    title: locale === 'zh' ? site.seo.title.zh : site.seo.title.en,
    description: locale === 'zh' ? site.seo.description.zh : site.seo.description.en,
    path: '/',
    locale,
    site,
    noIndex: shouldNoIndexSiteProfile(site),
  });
}

export function cityContentUnavailableMetadata(
  locale: Locale,
  site: SiteProfile,
  path: string,
  label = 'City content'
): Metadata {
  return buildMetadata({
    title:
      locale === 'zh'
        ? `${site.brandName} ${label} 需要本地內容來源`
        : `${site.brandName} ${label} Requires Local Content Sources`,
    description:
      locale === 'zh'
        ? `${site.brandName} 尚未接入此頁所需的城市專屬內容，不會回退顯示 ChineseArizona 或 Arizona 內容。`
        : `${site.brandName} does not have city-specific content connected for this page and will not fall back to ChineseArizona or Arizona content.`,
    path,
    locale,
    site,
    noIndex: true,
  });
}

export function publisherPageMetadata(
  locale: Locale,
  slug: PublisherPageSlug,
  site: SiteProfile = defaultSiteProfile,
  paused = false
): Metadata {
  const page = getPublisherPageCopy(slug, locale, site, paused);

  return buildMetadata({
    title: `${page.title} | ${site.brandName}`,
    description: page.description,
    path: `/${slug}`,
    locale,
    site,
  });
}
