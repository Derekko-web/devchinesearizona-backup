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

vi.mock('next/image', () => ({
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
});
