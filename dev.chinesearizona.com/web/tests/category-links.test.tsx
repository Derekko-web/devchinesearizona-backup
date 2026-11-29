import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDirectoryFilterOptions } from '@/lib/directory';
import { siteProfiles } from '@/lib/site-config';

const pathname = vi.hoisted(() => ({ value: '/news' }));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const allProfessional = ['real-estate', 'legal-finance', 'medical', 'education', 'home-services'];

// English links may or may not carry the /en prefix (#443); either is the same page.
const en = (path: string) => new RegExp(`href="(?:/en)?${path.replace(/[?]/g, '\\?')}"`);

describe('footer links to professional category pages', () => {
  it('links every English page to the paying categories', async () => {
    pathname.value = '/news/some-story';
    const Footer = (await import('@/components/Footer')).default;

    const html = renderToStaticMarkup(<Footer site={siteProfiles.arizona} linkedCategorySlugs={allProfessional} />);

    expect(html).toContain('Find a professional');
    for (const slug of allProfessional) {
      expect(html).toMatch(en(`/business/category/${slug}`));
    }
    expect(html).toContain('>Realtors &amp; Real Estate<');
  });

  it('links only categories with 3+ public listings (#562)', async () => {
    pathname.value = '/zh/news';
    vi.resetModules();
    const Footer = (await import('@/components/Footer')).default;

    const thin = renderToStaticMarkup(
      <Footer site={siteProfiles.arizona} linkedCategorySlugs={allProfessional.filter((slug) => slug !== 'home-services')} />
    );
    expect(thin).toContain('href="/zh/business/category/medical"');
    expect(thin).not.toContain('/business/category/home-services');
    expect(thin).not.toContain('居家維修');

    // Without counts, link nothing rather than risk an empty page.
    expect(renderToStaticMarkup(<Footer site={siteProfiles.arizona} />)).not.toContain('找專業服務');
  });

  it('uses Chinese labels and /zh links on Chinese pages', async () => {
    pathname.value = '/zh/news';
    vi.resetModules();
    const Footer = (await import('@/components/Footer')).default;

    const html = renderToStaticMarkup(<Footer site={siteProfiles.arizona} linkedCategorySlugs={allProfessional} />);

    expect(html).toContain('找專業服務');
    expect(html).toContain('href="/zh/business/category/medical"');
    expect(html).toContain('>律師、會計與保險<');
  });

  it('only links categories a city site offers, and none on a site without live listings', async () => {
    pathname.value = '/';
    vi.resetModules();
    const Footer = (await import('@/components/Footer')).default;

    const austin = renderToStaticMarkup(<Footer site={siteProfiles.austin} linkedCategorySlugs={allProfessional} />);
    expect(austin).toMatch(en('/business/category/real-estate'));
    expect(austin).not.toContain('/business/category/home-services');

    const noData = renderToStaticMarkup(
      <Footer
        site={{
          ...siteProfiles.arizona,
          directory: {
            ...siteProfiles.arizona.directory,
            listingSource: { ...siteProfiles.arizona.directory.listingSource, state: 'required' },
          },
        }}
        linkedCategorySlugs={allProfessional}
      />
    );
    expect(noData).not.toContain('Find a professional');
  });
});

describe('directory quick category links', () => {
  it('counts listings per category in the filter options', async () => {
    const options = await getDirectoryFilterOptions(siteProfiles.arizona);

    expect(options.categoryCounts.dining).toBeGreaterThanOrEqual(3);
    expect(Object.values(options.categoryCounts).reduce((sum, count) => sum + count, 0)).toBeGreaterThan(0);
  });

  it('shows quick categories only with enough listings, linked to their landing page (#562)', async () => {
    pathname.value = '/business';
    vi.resetModules();
    const [{ DirectoryPageView }, { categoryCounts }] = await Promise.all([
      import('@/views/directory-page'),
      getDirectoryFilterOptions(siteProfiles.arizona),
    ]);

    const html = renderToStaticMarkup(
      await DirectoryPageView({ locale: 'en', searchParams: {}, site: siteProfiles.arizona })
    );

    for (const slug of ['dining', 'real-estate', 'medical', 'education', 'local-services']) {
      if ((categoryCounts[slug] ?? 0) >= 3) {
        expect(html).toMatch(en(`/business/category/${slug}`));
      }
      expect(html).not.toMatch(en(`/business?category=${slug}`));
    }
    expect(html).toMatch(en('/business/category/dining'));
  });
});

describe('thin and empty categories are not linked (#562)', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/directory');
    vi.resetModules();
  });

  // The fixtures with home services cut to one listing and local services to two.
  async function loadThin() {
    vi.resetModules();
    vi.doMock('@/lib/directory', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/directory')>();
      const thin = (businesses: Awaited<ReturnType<typeof actual.getDirectoryBusinesses>>) => {
        const kept = { 'home-services': 1, 'local-services': 2 } as Record<string, number>;
        const seen: Record<string, number> = {};
        return businesses.filter((business) => {
          const limit = kept[business.categorySlug];
          if (limit === undefined) {
            return true;
          }
          seen[business.categorySlug] = (seen[business.categorySlug] ?? 0) + 1;
          return seen[business.categorySlug] <= limit;
        });
      };
      return {
        ...actual,
        getDirectoryBusinesses: async (...args: Parameters<typeof actual.getDirectoryBusinesses>) =>
          thin(await actual.getDirectoryBusinesses(...args)),
        getDirectoryFilterOptions: async (site: Parameters<typeof actual.getDirectoryFilterOptions>[0]) => {
          const options = await actual.getDirectoryFilterOptions(site);
          const listings = thin(await actual.getDirectoryBusinesses({}, { limit: 500, site }));
          const categoryCounts: Record<string, number> = {};
          for (const business of listings) {
            categoryCounts[business.categorySlug] = (categoryCounts[business.categorySlug] ?? 0) + 1;
          }
          return { ...options, categoryCounts };
        },
      };
    });
    const [metro, home, directoryPage] = await Promise.all([
      import('@/lib/metro-categories'),
      import('@/views/home-page'),
      import('@/views/directory-page'),
    ]);
    return { ...metro, ...home, ...directoryPage };
  }

  it('leaves them out of the footer list, homepage tiles and chips, and directory chips and filter', async () => {
    const { getLinkableCategorySlugs, HomePageView, DirectoryPageView } = await loadThin();

    const linked = await getLinkableCategorySlugs(siteProfiles.arizona);
    expect(linked).toContain('dining');
    expect(linked).toContain('medical');
    for (const slug of ['home-services', 'local-services', 'moving', 'travel', 'jobs']) {
      expect(linked).not.toContain(slug);
    }

    pathname.value = '/zh';
    const home = renderToStaticMarkup(await HomePageView({ locale: 'zh', site: siteProfiles.arizona }));
    expect(home).not.toContain('汽車服務');
    expect(home).not.toContain('家居服務');
    expect(home).not.toContain('/business/category/home-services');
    expect(home).not.toContain('/business/category/local-services');
    expect(home).not.toContain('category=local-services');
    expect(home).toContain('href="/zh/business/category/real-estate"');
    expect(home).toContain('美容養生');

    pathname.value = '/zh/business';
    const directory = renderToStaticMarkup(
      await DirectoryPageView({ locale: 'zh', searchParams: {}, site: siteProfiles.arizona })
    );
    for (const slug of ['home-services', 'local-services', 'moving', 'travel', 'jobs']) {
      expect(directory).not.toContain(`<option value="${slug}">`);
    }
    expect(directory).toContain('<option value="dining">');
    expect(directory).not.toContain('/business/category/local-services');

    // A category already chosen stays in the filter, so the form shows what is applied.
    const chosen = renderToStaticMarkup(
      await DirectoryPageView({ locale: 'zh', searchParams: { category: 'local-services' }, site: siteProfiles.arizona })
    );
    expect(chosen).toContain('<option value="local-services" selected="">');
  });
});
