import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/image')>()),
  default: ({
    alt,
    src,
    fill: _fill,
    priority: _priority,
    ...props
  }: {
    alt: string;
    src: string | { src?: string };
    fill?: boolean;
    priority?: boolean;
    [key: string]: unknown;
  }) => {
    void _fill;
    void _priority;
    const resolvedSrc = typeof src === 'string' ? src : src.src ?? '';

    return (
      // The mock intentionally renders a plain img so server-side markup tests stay dependency-light.
      // eslint-disable-next-line @next/next/no-img-element
      <img alt={alt} src={resolvedSrc} {...props} />
    );
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/business/r-g-lounge-san-francisco',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    signOut: vi.fn(async () => null),
  }),
}));
describe('directory search page (#545)', () => {
  it('shows the count and "no results" above the filters, with a way out instead of a dead end', async () => {
    const { DirectoryPageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(
      await DirectoryPageView({ locale: 'zh', searchParams: { q: '牙醫', city: 'Nowhere' } })
    );

    const noResults = html.indexOf('data-testid="directory-no-results"');
    expect(noResults).toBeGreaterThan(-1);
    // Phones see the count and "no results" right under the search box: the
    // filters start folded behind the 篩選 button (#600).
    expect(html).toMatch(/id="directory-filter-panel" class="hidden lg:grid/);
    const searchFormEnd = html.indexOf('</form>', html.indexOf('role="search"'));
    expect(html.indexOf('data-testid="directory-summary"')).toBeGreaterThan(searchFormEnd);
    expect(noResults).toBeGreaterThan(searchFormEnd);
    expect(html).toContain(`href="/zh/business?q=${encodeURIComponent('牙醫')}"`);
    expect(html).toContain('在全部城市搜尋');
    expect(html).toContain('href="/zh/business/category/medical"');
  });

  it('separates state resources from paid listings and preserves explicit filters on empty repair searches', async () => {
    const { DirectoryPageView } = await import('@/views/site-pages');
    const { siteProfiles } = await import('@/lib/site-config');
    const searchParams = { q: 'Tucson plumber', language: 'Cantonese' };
    for (const locale of ['en', 'zh'] as const) {
      const html = renderToStaticMarkup(await DirectoryPageView({ locale, searchParams }));
      expect(html).toContain('data-testid="directory-no-results"');
      expect(html).toContain('data-testid="repair-help"');
      expect(html).toContain('/contractor-search');
      expect(html).toContain('/Free-Emergency-Plumbing-Repairs');
      expect(html).toContain('https://211arizona.org/about-us/');
      expect(html).toContain(locale === 'zh' ? 'https://pcoa.org/zh-CN/directory?cat_id=252' : 'https://pcoa.org/directory?cat_id=252');
      expect(html).toContain(locale === 'zh' ? '口譯' : 'interpreter');
      expect(html).not.toMatch(/Official Arizona home repair resources|亞利桑那州官方修繕資訊/);
      expect(html).toContain('referrerPolicy="no-referrer"');
      expect(html).toContain(locale === 'zh' ? '查詢亞利桑那州承包商執照' : 'Arizona contractor license lookup');
      expect(html).toContain('language=Cantonese');
      expect(html).not.toContain('data-contact-action=');
    }
    const otherSite = renderToStaticMarkup(await DirectoryPageView({ locale: 'en', site: siteProfiles.austin, searchParams }));
    expect(otherSite).not.toContain('data-testid="repair-help"');
    const otherService = renderToStaticMarkup(await DirectoryPageView({ locale: 'zh', searchParams: { q: '牙醫', city: 'Nowhere' } }));
    expect(otherService).not.toContain('data-testid="repair-help"');
  });

  it('finds Chinese queries and names cities in Chinese on Chinese pages', async () => {
    const { DirectoryPageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(await DirectoryPageView({ locale: 'zh', searchParams: { q: '醫生' } }));

    expect(html).not.toContain('data-testid="directory-no-results"');
    expect(html).toContain('<option value="Chandler">錢德勒</option>');
    expect(html).not.toContain('<option value="Chandler">Chandler</option>');
  });

  it('has one search box, with the filters behind a 篩選 button that counts them (#600)', async () => {
    const { DirectoryPageView } = await import('@/views/site-pages');
    const html = renderToStaticMarkup(
      await DirectoryPageView({ locale: 'zh', searchParams: { q: '醫生', city: 'Chandler', sort: 'newest' } })
    );

    expect(html.match(/name="q"/g)).toHaveLength(1);
    expect(html).toContain('aria-controls="directory-filter-panel"');
    expect(html).toContain('aria-expanded="false"');
    // City and sort count; the keyword is in the box itself, so it does not.
    expect(html).toMatch(/篩選<span[^>]*>2<\/span>/);
    expect(html).toContain('<option value="Chandler" selected="">錢德勒</option>');
  });

  it('starts the homepage search on all cities', async () => {
    const { HomePageView } = await import('@/views/home-page');
    const html = renderToStaticMarkup(await HomePageView({ locale: 'zh' }));

    expect(html).toContain('<option value="" selected="">全部城市</option>');
    expect(html).not.toMatch(/<option value="Tempe" selected="">/);
  });

  it('labels the Arizona city link for the directory it opens in both languages', async () => {
    const { HomePageView } = await import('@/views/home-page');
    for (const locale of ['en', 'zh'] as const) {
      const html = renderToStaticMarkup(await HomePageView({ locale }));
      expect(html).toMatch(locale === 'zh'
        ? /<a href="\/zh\/business"[^>]*>依城市瀏覽/
        : /<a href="\/business"[^>]*>Browse by city/);
      expect(html).not.toMatch(/View map|查看地圖/);
    }
  });
});

describe('mobile search refinement (#683)', () => {
  it('relaxes the selected city or language separately while retaining the other filters and sort', async () => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    const html = renderToStaticMarkup(await DirectoryPageView({
      locale: 'en',
      searchParams: {
        q: 'Mandarin dentist', city: 'Nowhere', category: 'medical', language: 'Mandarin',
        payment: 'alipay', sort: 'newest', page: '3',
      },
    })).replaceAll('&amp;', '&');

    expect(html).toContain('Search all cities');
    expect(html).toContain('href="/business?q=Mandarin+dentist&category=medical&language=Mandarin&payment=alipay&sort=newest"');
    expect(html).toContain('Search any language');
    expect(html).toContain('href="/business?q=dentist&city=Nowhere&category=medical&payment=alipay&sort=newest"');
    expect(html).toContain('aria-label="Remove Alipay filter"');
    expect(html).toContain('href="/business?q=Mandarin+dentist&city=Nowhere&category=medical&language=Mandarin&sort=newest"');
    expect(html).not.toContain('page=3');
    expect(html).not.toContain('Copy search link');
  });

  it('keeps only relevant categories and drops distance sorting when removing the city', async () => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    const html = renderToStaticMarkup(await DirectoryPageView({
      locale: 'zh', searchParams: { q: '水電', city: 'Nowhere', sort: 'distance' },
    }));
    expect(html).toContain('找不到符合「水電」的商家');
    expect(html).toContain(`href="/zh/business?q=${encodeURIComponent('水電')}"`);
    expect(html).not.toContain('href="/zh/business/category/dining"');
    expect(html).not.toContain('href="/zh/business/category/real-estate"');
  });

  it('handles repeated search parameters identically for the form and canonical metadata', async () => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    const { directoryMetadata } = await import('@/lib/page-metadata/directory');
    const searchParams = { q: [' 醫生 ', 'ignored'], sort: ['featured', 'distance'] };
    const html = renderToStaticMarkup(await DirectoryPageView({ locale: 'zh', searchParams }));
    expect(html).toContain('value="醫生"');
    expect(html).not.toContain('ignored');
    expect(html).toContain('複製搜尋連結');
    expect(directoryMetadata('zh', '/business', searchParams).robots).toMatchObject({ index: false });
  });

  it('hides the submission action in read-only Arizona mode', async () => {
    const mode = await import('@/lib/directory-mode');
    const { DirectoryPageView } = await import('@/views/directory-page');
    const readOnly = vi.spyOn(mode, 'isReadOnlyDirectory').mockReturnValue(true);
    try {
      const html = renderToStaticMarkup(await DirectoryPageView({ locale: 'zh', searchParams: {} }));
      expect(html).not.toContain('href="/zh/add-business"');
      expect(html).toContain('role="search"');
    } finally {
      readOnly.mockRestore();
    }
  });
});
