import { readFileSync } from 'node:fs';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseBilingualDetails, BilingualDetailsError } from '@/lib/business-bilingual';
import {
  findProfessionBySlug,
  isProfession,
  MIN_PROFESSION_LISTINGS,
  PROFESSIONS,
  professionDefinitions,
  professionPath,
  type Profession,
} from '@/lib/professions';
import { siteProfiles } from '@/lib/site-config';
import type { Business, LanguageOption } from '@/lib/types';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src, fill: _fill, ...props }: { alt: string; src: string; fill?: boolean; [key: string]: unknown }) => {
    void _fill;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={String(src)} {...props} />;
  },
}));

const site = siteProfiles.arizona;

type ListingSpec = { slug: string; category: string; profession?: Profession; languages: LanguageOption[] };

async function buildListings(specs: ListingSpec[]): Promise<Business[]> {
  const { getDirectoryBusinessBySlug } = await import('@/lib/directory');
  const base = (await getDirectoryBusinessBySlug('grace-tung-gilbert', { site }))!;
  return specs.map((spec) => ({
    ...base,
    id: spec.slug,
    slug: spec.slug,
    name: { en: `Listing ${spec.slug}`, zh: `商家 ${spec.slug}` },
    categorySlug: spec.category,
    city: 'Chandler',
    profession: spec.profession,
    languages: spec.languages,
    sponsored: false,
    paidPlans: [],
    lastUpdated: '2026-11-20T00:00:00.000Z',
  }));
}

const dentists = (chinese: number, total: number): ListingSpec[] =>
  Array.from({ length: total }, (_, index) => ({
    slug: `dentist-${index}`,
    category: 'medical',
    profession: 'dentist' as const,
    languages: (index < chinese ? ['English', 'Mandarin'] : ['English']) as LanguageOption[],
  }));

async function loadWithListings(listings: Business[]) {
  vi.resetModules();
  vi.doMock('@/lib/directory', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/directory')>()),
    getDirectoryBusinesses: vi.fn(async () => listings),
  }));
  const [metadata, views, sitemap, metro] = await Promise.all([
    import('@/lib/page-metadata'),
    import('@/views/site-pages'),
    import('@/app/sitemap'),
    import('@/lib/metro-categories'),
  ]);
  return { ...metadata, ...views, ...sitemap, ...metro };
}

afterEach(() => {
  vi.doUnmock('@/lib/directory');
  vi.resetModules();
});

describe('profession list', () => {
  it('matches the values the migration allows', () => {
    const sql = readFileSync('supabase/migrations/20261129_add_business_profession.sql', 'utf8');
    const allowed = Array.from(sql.matchAll(/'([a-z-]+)'/g), (match) => match[1]);
    expect(allowed).toEqual([...PROFESSIONS]);
    expect(professionDefinitions.map((definition) => definition.value)).toEqual([...PROFESSIONS]);
  });

  it('gives each profession one page URL under its category', () => {
    const paths = professionDefinitions.map(professionPath);
    expect(new Set(paths).size).toBe(paths.length);
    expect(professionPath(findProfessionBySlug('medical', 'dentists')!)).toBe('/business/category/medical/dentists');
    expect(findProfessionBySlug('legal-finance', 'dentists')).toBeUndefined();
    expect(isProfession('cpa')).toBe(false);
    expect(MIN_PROFESSION_LISTINGS).toBe(3);
  });

  it('lets owners set, keep or clear the profession', () => {
    expect(parseBilingualDetails({ profession: 'dentist' }, 'en').profession).toBe('dentist');
    expect(parseBilingualDetails({ profession: '' }, 'en').profession).toBeNull();
    expect('profession' in parseBilingualDetails({}, 'en')).toBe(false);
    expect(() => parseBilingualDetails({ profession: 'pilot' }, 'zh')).toThrow(BilingualDetailsError);
  });
});

describe('profession pages', () => {
  it('say Chinese-speaking in the title only when every listing records a Chinese language (#614)', async () => {
    const listings = await buildListings([...dentists(3, 3), { slug: 'gp', category: 'medical', profession: 'physician', languages: ['English'] }]);
    const { professionMetadata } = await loadWithListings(listings);

    const en = await professionMetadata('en', 'medical', 'dentists', site);
    const zh = await professionMetadata('zh', 'medical', 'dentists', site);
    expect(en?.title).toBe('Chinese-Speaking Dentists in Phoenix Metro & Arizona | ChineseArizona');
    expect(en?.description).toContain('3 listings, 3 of them with a Chinese language on record (Mandarin, Cantonese or Taiwanese)');
    expect(zh?.title).toBe('大鳳凰城與亞利桑那會說中文的牙醫 | ChineseArizona');
    expect(zh?.description).toContain('其中 3 筆登記可用中文服務（國語、粵語或台語）');
    expect(en?.alternates).toMatchObject({
      canonical: 'https://chinesearizona.com/business/category/medical/dentists',
      languages: { zh: 'https://chinesearizona.com/zh/business/category/medical/dentists' },
    });
    expect(zh?.alternates?.canonical).toBe('https://chinesearizona.com/zh/business/category/medical/dentists');
  });

  it('does not advertise a spoken language for a profession when one entry has only a generic Chinese tag', async () => {
    const entries = dentists(3, 4);
    entries[3].languages = ['English', 'Chinese'];
    const { professionMetadata } = await loadWithListings(await buildListings(entries));
    const en = await professionMetadata('en', 'medical', 'dentists', site);
    const zh = await professionMetadata('zh', 'medical', 'dentists', site);
    expect(en?.title).not.toContain('Chinese-Speaking');
    expect(en?.description).toContain('4 listings, 3 of them');
    expect(zh?.title).not.toContain('會說中文');
    expect(zh?.description).toContain('其中 3 筆登記可用中文服務');
  });

  it('keep the plain title over a mixed list, and say how many speak Chinese in the description (#614)', async () => {
    // Like the live dentists page: 4 record a Chinese language, 1 does not.
    const listings = await buildListings(dentists(4, 5));
    const { professionMetadata, ProfessionPageView } = await loadWithListings(listings);

    const en = await professionMetadata('en', 'medical', 'dentists', site);
    const zh = await professionMetadata('zh', 'medical', 'dentists', site);
    expect(en?.title).toBe('Dentists in Phoenix Metro & Arizona | ChineseArizona');
    expect(en?.description).toContain('5 listings, 4 of them with a Chinese language on record');
    expect(zh?.title).toBe('大鳳凰城與亞利桑那牙醫 | ChineseArizona');
    expect(zh?.description).toContain('共 5 筆，其中 4 筆登記可用中文服務');

    const html = renderToStaticMarkup(
      (await ProfessionPageView({ locale: 'zh', category: 'medical', profession: 'dentists', site }))!
    );
    const h1 = html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];
    expect(h1).toBe('大鳳凰城與亞利桑那牙醫');
    // The Chinese-speaking section heading stays, over only those four.
    expect(html).toContain('會說中文的牙醫（4）');
    const chineseGroup = html.slice(
      html.indexOf('data-listing-group="chinese-speaking"'),
      html.indexOf('data-listing-group="other"')
    );
    expect(chineseGroup).toContain('商家 dentist-3');
    expect(chineseGroup).not.toContain('商家 dentist-4');
    expect(html.slice(html.indexOf('data-listing-group="other"'))).toContain('商家 dentist-4');
    // Nothing is sponsored, so there is no sponsor fine print either.
    expect(html).not.toContain('贊助排序只會影響');
    // Owners still get one plain line to advertise (#619).
    expect(html).toContain('href="/zh/advertise?plan=sponsored-category#contact"');
    expect(html).toContain('在這個分類刊登廣告');
  });

  it('keep the plain wording when fewer than three record a Chinese language', async () => {
    const { professionMetadata } = await loadWithListings(await buildListings(dentists(2, 4)));

    const en = await professionMetadata('en', 'medical', 'dentists', site);
    expect(en?.title).toBe('Dentists in Phoenix Metro & Arizona | ChineseArizona');
    expect(en?.description).not.toContain('Chinese-speaking');
    expect(en?.description).not.toContain('Chinese language on record');
  });

  it('list only that profession, with breadcrumbs and the claim prompt', async () => {
    const listings = await buildListings([...dentists(3, 3), { slug: 'gp', category: 'medical', profession: 'physician', languages: ['Mandarin'] }]);
    const { ProfessionPageView } = await loadWithListings(listings);

    const html = renderToStaticMarkup(
      (await ProfessionPageView({ locale: 'zh', category: 'medical', profession: 'dentists', site }))!
    );
    expect(html).toContain('大鳳凰城與亞利桑那會說中文的牙醫');
    expect(html).toContain('商家 dentist-0');
    expect(html).not.toContain('商家 gp');
    expect(html).toContain('href="/zh/business/category/medical"');
    expect(html).toContain('href="/zh/add-business"');
    expect(html).toContain('免費認領');
  });

  it('page at 24 like category pages, with later pages noindex, follow (#619)', async () => {
    const { ProfessionPageView, professionMetadata } = await loadWithListings(await buildListings(dentists(20, 30)));
    const render = async (page: number) => {
      const rendered = await ProfessionPageView({ locale: 'zh', category: 'medical', profession: 'dentists', site, page });
      return rendered ? renderToStaticMarkup(rendered) : null;
    };
    // Cards only: the structured data lists every listing on each page.
    const count = (html: string) =>
      new Set(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '').match(/商家 dentist-\d+/g)).size;

    const first = (await render(1))!;
    expect(count(first)).toBe(24);
    expect(first).toContain('顯示 1-24，共 30 筆');
    expect(first).toContain('會說中文的牙醫（20）');
    expect(first).toContain('href="/zh/business/category/medical/dentists?page=2"');

    const second = (await render(2))!;
    expect(count(second)).toBe(6);
    expect(second).toContain('顯示 25-30，共 30 筆');
    expect(second).not.toContain('會說中文的牙醫');
    expect(await render(3)).toBeNull();

    const meta = await professionMetadata('zh', 'medical', 'dentists', site, 2);
    expect(meta?.alternates?.canonical).toBe('https://chinesearizona.com/zh/business/category/medical/dentists?page=2');
    expect(meta?.robots).toEqual({ index: false, follow: true });
    expect(await professionMetadata('zh', 'medical', 'dentists', site, 3)).toBeNull();
  });

  it('are not built, linked or in the sitemap with fewer than three listings', async () => {
    const listings = await buildListings([
      ...dentists(3, 3),
      { slug: 'lawyer-1', category: 'legal-finance', profession: 'attorney', languages: ['Mandarin'] },
      { slug: 'lawyer-2', category: 'legal-finance', profession: 'attorney', languages: ['Mandarin'] },
    ]);
    const { professionMetadata, ProfessionPageView, MetroCategoryPageView, buildSitemap } = await loadWithListings(listings);

    expect(await professionMetadata('en', 'legal-finance', 'attorneys', site)).toBeNull();
    expect(await ProfessionPageView({ locale: 'en', category: 'legal-finance', profession: 'attorneys', site })).toBeNull();
    expect(await ProfessionPageView({ locale: 'en', category: 'legal-finance', profession: 'dentists', site })).toBeNull();

    const urls = (await buildSitemap(site)).map((entry) => entry.url);
    expect(urls).toContain('https://chinesearizona.com/business/category/medical/dentists');
    expect(urls).toContain('https://chinesearizona.com/zh/business/category/medical/dentists');
    expect(urls.some((url) => url.includes('/attorneys'))).toBe(false);

    const medical = renderToStaticMarkup((await MetroCategoryPageView({ locale: 'en', category: 'medical', site }))!);
    expect(medical).toContain('Browse by profession');
    expect(medical).toMatch(/href="[^"]*\/business\/category\/medical\/dentists"/);
    const legal = renderToStaticMarkup((await MetroCategoryPageView({ locale: 'en', category: 'legal-finance', site }))!);
    expect(legal).not.toContain('/attorneys');
  });

  it('are linked from the guides that discuss the profession', async () => {
    const { GuideDetailPageView } = await loadWithListings(await buildListings(dentists(3, 3)));

    const html = renderToStaticMarkup(await GuideDetailPageView({ locale: 'en', slug: 'mandarin-speaking-doctor-dentist-phoenix' }));
    expect(html).toContain('data-testid="guide-profession-links"');
    expect(html).toMatch(/href="[^"]*\/business\/category\/medical\/dentists"/);
    // Doctors have no page in this data set, so they are not linked.
    expect(html).not.toContain('/business/category/medical/doctors');
  });
});

describe('profession column rollout', () => {
  it('still loads a listing when the profession column does not exist yet', async () => {
    const env = process.env as Record<string, string | undefined>;
    const originalNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    const selects: string[] = [];
    const row = {
      id: 'b1',
      slug: 'grace-tung-gilbert',
      name_en: 'Grace Tung',
      name_zh_tw: null,
      city: 'Gilbert',
      status: 'live',
      phone: '480-555-0101',
      address: '1 Main St',
      description_en: 'Realtor',
      languages: ['English', 'Mandarin'],
    };
    vi.resetModules();
    vi.doMock('@/lib/supabase', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/supabase')>()),
      getSupabaseClient: () => ({
        from: () => ({
          select: (fields: string) => {
            selects.push(fields);
            const missing = fields.includes('profession');
            return {
              eq: () => ({
                maybeSingle: async () =>
                  missing ? { data: null, error: { message: 'column businesses.profession does not exist' } } : { data: row, error: null },
              }),
            };
          },
        }),
      }),
      getSupabaseServiceClient: () => null,
      isSupabaseConfigured: () => true,
      isSupabaseServiceConfigured: () => false,
    }));

    try {
      const { getDirectoryBusinessBySlug } = await import('@/lib/directory');
      const business = await getDirectoryBusinessBySlug('grace-tung-gilbert', { site, includeNonPublic: true });

      expect(business?.slug).toBe('grace-tung-gilbert');
      expect(business?.profession).toBeUndefined();
      expect(selects).toHaveLength(2);
      expect(selects[0]).toContain('profession');
      expect(selects[1]).not.toContain('profession');
    } finally {
      env.NODE_ENV = originalNodeEnv;
      vi.doUnmock('@/lib/supabase');
    }
  });
});

describe('profession page wording', () => {
  it('heads the Chinese-speaking section with the profession, and never says "Chinese-speaking Chinese schools"', async () => {
    const listings = await buildListings([
      ...dentists(3, 4),
      ...Array.from({ length: 3 }, (_, index) => ({
        slug: `school-${index}`,
        category: 'education',
        profession: 'language-school' as const,
        languages: ['Mandarin'] as LanguageOption[],
      })),
    ]);
    const { professionMetadata, ProfessionPageView } = await loadWithListings(listings);

    const dentistHtml = renderToStaticMarkup(
      (await ProfessionPageView({ locale: 'en', category: 'medical', profession: 'dentists', site }))!
    );
    expect(dentistHtml).toContain('Chinese-speaking dentists (3)');
    expect(dentistHtml).toContain('Other listings (1)');

    expect((await professionMetadata('en', 'education', 'language-schools', site))?.title).toBe(
      'Chinese &amp; Language Schools in Phoenix Metro &amp; Arizona | ChineseArizona'.replace(/&amp;/g, '&')
    );
    expect((await professionMetadata('zh', 'education', 'language-schools', site))?.title).toBe(
      '大鳳凰城與亞利桑那中文學校與語言學校 | ChineseArizona'
    );
  });
});
