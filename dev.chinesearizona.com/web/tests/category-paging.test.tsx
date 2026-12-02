import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { buildSitemap } from '@/app/sitemap';
import { LISTING_PAGE_SIZE, paginateListings, parseListingPage } from '@/lib/listing-pages';
import {
  formatChineseSpeakingHeading,
  formatOtherListingsHeading,
  getMetroCategoryPageData,
  hasChineseSpeakingSection,
  orderChineseSpeakingFirst,
  slugifyCity,
  splitChineseSpeakingListings,
  splitSponsoredListings,
} from '@/lib/metro-categories';
import { cityCategoryMetadata, metroCategoryMetadata } from '@/lib/page-metadata';
import { siteProfiles } from '@/lib/site-config';
import type { Business } from '@/lib/types';
import { CityCategoryPageView, MetroCategoryPageView } from '@/views/site-pages';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src, fill, ...props }: { alt: string; src: string; fill?: boolean; [key: string]: unknown }) => {
    void fill;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={String(src)} {...props} />;
  },
}));

const site = siteProfiles.arizona;

async function renderMetro(page: number) {
  const rendered = await MetroCategoryPageView({ locale: 'zh', category: 'dining', site, page });
  return rendered ? renderToStaticMarkup(rendered) : null;
}

// Listing slugs in the order their cards appear.
function cardSlugs(html: string, known: Set<string>): string[] {
  const seen: string[] = [];
  for (const [, slug] of html.matchAll(/href="\/zh\/business\/([a-z0-9-]+)"/g)) {
    if (known.has(slug) && !seen.includes(slug)) {
      seen.push(slug);
    }
  }
  return seen;
}

async function diningOrder(): Promise<Business[]> {
  const data = (await getMetroCategoryPageData('dining', site))!;
  const { organic } = splitSponsoredListings(data.listings);
  return hasChineseSpeakingSection(data.listings) ? orderChineseSpeakingFirst(organic) : organic;
}

describe('category and city lists page at 24 (#619)', () => {
  it('reads ?page= as a whole number from 1, and anything else as page 1', () => {
    expect(parseListingPage(undefined)).toBe(1);
    expect(parseListingPage('')).toBe(1);
    expect(parseListingPage('abc')).toBe(1);
    expect(parseListingPage('0')).toBe(1);
    expect(parseListingPage('-2')).toBe(1);
    expect(parseListingPage('2.5')).toBe(1);
    expect(parseListingPage('2')).toBe(2);
    expect(parseListingPage(['3', '4'])).toBe(3);
    expect(LISTING_PAGE_SIZE).toBe(24);
    expect(paginateListings([1, 2, 3], 2)).toBeNull();
    expect(paginateListings([], 1)?.items).toEqual([]);
  });

  it('shows the first 24 dining listings on the plain URL, in the same order as before', async () => {
    const order = await diningOrder();
    expect(order.length).toBeGreaterThan(48);
    const known = new Set(order.map((business) => business.slug));
    const html = (await renderMetro(1))!;

    expect(cardSlugs(html, known)).toEqual(order.slice(0, 24).map((business) => business.slug));
    expect(html).toContain(`顯示 1-24，共 ${order.length} 筆`);
    expect(html).toContain('href="/zh/business/category/dining?page=2"');
    expect(html).toContain('rel="next"');
    // No link back from page 1.
    expect(html).not.toContain('rel="prev"');
  });

  it('shows the next 24 on page 2, linking back to the plain URL', async () => {
    const order = await diningOrder();
    const known = new Set(order.map((business) => business.slug));
    const html = (await renderMetro(2))!;

    expect(cardSlugs(html, known)).toEqual(order.slice(24, 48).map((business) => business.slug));
    expect(html).toContain(`顯示 25-48，共 ${order.length} 筆`);
    expect(html).toMatch(/href="\/zh\/business\/category\/dining" rel="prev"/);
    expect(html).toContain('href="/zh/business/category/dining?page=3"');
  });

  it('keeps Chinese-speaking listings first, with whole-group counts in the headings', async () => {
    const data = (await getMetroCategoryPageData('dining', site))!;
    expect(hasChineseSpeakingSection(data.listings)).toBe(true);
    const { chineseSpeaking, others } = splitChineseSpeakingListings(splitSponsoredListings(data.listings).organic);
    // The fixture has fewer Chinese-speaking restaurants than one page, so page 1
    // holds them all and the last page holds only the rest.
    expect(chineseSpeaking.length).toBeLessThan(24);
    const last = Math.ceil((chineseSpeaking.length + others.length) / 24);
    const firstPage = (await renderMetro(1))!;
    const lastPage = (await renderMetro(last))!;
    const chineseHeading = formatChineseSpeakingHeading(data.summary.category, chineseSpeaking.length, 'zh');
    const otherHeading = formatOtherListingsHeading(others.length, 'zh');

    expect(firstPage).toContain(chineseHeading);
    expect(firstPage.indexOf(chineseHeading)).toBeLessThan(firstPage.indexOf(otherHeading));
    expect(lastPage).not.toContain('data-listing-group="chinese-speaking"');
    expect(lastPage).toContain(otherHeading);
  });

  it('answers 404 past the last page', async () => {
    const order = await diningOrder();
    const last = Math.ceil(order.length / 24);

    expect(await renderMetro(last)).not.toBeNull();
    expect(await renderMetro(last + 1)).toBeNull();
    expect(await metroCategoryMetadata('zh', 'dining', site, last + 1)).toBeNull();
  });

  it('keeps page 1 indexable on its plain URL, and makes later pages noindex, follow with their own canonical', async () => {
    const first = await metroCategoryMetadata('zh', 'dining', site, 1);
    const second = await metroCategoryMetadata('zh', 'dining', site, 2);
    const secondEn = await metroCategoryMetadata('en', 'dining', site, 2);

    expect(first?.alternates?.canonical).toBe('https://chinesearizona.com/zh/business/category/dining');
    expect(first?.robots).toBeUndefined();
    expect(String(first?.title)).not.toContain('頁）');

    expect(second?.alternates?.canonical).toBe('https://chinesearizona.com/zh/business/category/dining?page=2');
    expect(second?.robots).toEqual({ index: false, follow: true });
    expect(String(second?.title)).toContain('（第 2 頁） | ChineseArizona');
    expect(secondEn?.alternates?.canonical).toBe('https://chinesearizona.com/business/category/dining?page=2');
    expect(String(secondEn?.title)).toContain(' (Page 2) | ChineseArizona');
  });

  it('pages a city list the same way', async () => {
    const data = (await getMetroCategoryPageData('dining', site))!;
    const mesa = data.listings.filter((business) => slugifyCity(business.city) === 'mesa');
    expect(mesa.length).toBe(76);
    const render = async (page: number) => {
      const rendered = await CityCategoryPageView({ locale: 'zh', city: 'mesa', category: 'dining', site, page });
      return rendered ? renderToStaticMarkup(rendered) : null;
    };

    const last = (await render(4))!;
    expect(last).toContain('顯示 73-76，共 76 筆');
    expect(last).toMatch(/href="\/zh\/business\/mesa\/dining\?page=3" rel="prev"/);
    expect(last).not.toContain('rel="next"');
    expect(await render(5)).toBeNull();

    const meta = await cityCategoryMetadata('zh', 'mesa', 'dining', site, 2);
    expect(meta?.alternates?.canonical).toBe('https://chinesearizona.com/zh/business/mesa/dining?page=2');
    expect(meta?.robots).toEqual({ index: false, follow: true });
    expect(await cityCategoryMetadata('zh', 'mesa', 'dining', site, 5)).toBeNull();
  });

  it('shows no pager on a list of 24 or fewer', async () => {
    const rendered = await MetroCategoryPageView({ locale: 'zh', category: 'real-estate', site });
    const html = rendered ? renderToStaticMarkup(rendered) : '';

    expect(html).not.toContain('data-testid="listing-pager"');
    expect(await MetroCategoryPageView({ locale: 'zh', category: 'real-estate', site, page: 2 })).toBeNull();
  });

  it('keeps later pages out of the sitemap', async () => {
    const urls = (await buildSitemap(site)).map((entry) => entry.url);

    expect(urls).toContain('https://chinesearizona.com/zh/business/category/dining');
    expect(urls.some((url) => url.includes('?page='))).toBe(false);
  });
});
