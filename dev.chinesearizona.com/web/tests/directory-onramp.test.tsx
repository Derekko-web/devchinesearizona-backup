import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Business } from '@/lib/types';

// A way into the directory from Hidden Arizona and news pages (#645).

const state = vi.hoisted(() => ({ businesses: [] as unknown[] }));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={String(src)} />,
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/hidden-arizona',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/directory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/directory')>()),
  getDirectoryBusinesses: async () => state.businesses,
}));

let counter = 0;
function biz(overrides: Partial<Business> = {}): Business {
  counter += 1;
  return {
    id: `b-${counter}`,
    slug: `listing-${counter}`,
    name: { en: `Listing ${String(counter).padStart(2, '0')}`, zh: `商家${counter}` },
    categorySlug: 'dining',
    city: 'Tempe',
    region: 'East Valley',
    address: `${counter} Main St`,
    phone: `(480) 839-${1000 + counter}`,
    gallery: [],
    shortDescription: { en: 'A listing.', zh: '一家商家。' },
    description: { en: 'A listing.', zh: '一家商家。' },
    services: [],
    languages: ['English'],
    searchAliases: [],
    verified: false,
    bilingual: false,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    rating: 0,
    reviewCount: 0,
    lastUpdated: '2026-11-01T00:00:00.000Z',
    status: 'live',
    verificationState: 'editor_verified',
    hours: [],
    ...overrides,
  };
}

beforeEach(() => {
  counter = 0;
  state.businesses = [];
});

describe('picking listings for a real city', () => {
  it('puts restaurants first and the same city before the rest of the metro', async () => {
    const { pickOnRampListings } = await import('@/lib/directory-onramp');
    const tempeDoctor = biz({ categorySlug: 'medical' });
    const tempeNoodles = biz();
    const mesaDumplings = biz({ city: 'Mesa' });

    const picked = pickOnRampListings([tempeDoctor, mesaDumplings, tempeNoodles], 'Tempe', { preferCategory: 'dining' })!;
    expect(picked.listings.map((business) => business.id)).toEqual([tempeNoodles.id, mesaDumplings.id, tempeDoctor.id]);
    expect(picked.scope).toBe('metro');
    expect(picked.metroLabel?.en).toBe('the Phoenix area');
    expect(picked.directoryCity).toBe('Tempe');
  });

  it('never shows hidden or unpublished listings, and paid status does not move a listing up', async () => {
    const { pickOnRampListings } = await import('@/lib/directory-onramp');
    const hidden = biz({ status: 'suppressed' });
    const pending = biz({ status: 'pending_review' });
    const sponsoredThin = biz({ sponsored: true, phone: undefined, shortDescription: { en: '', zh: '' } });
    const full = biz({ website: 'https://lotusnoodles.com', hours: [{ label: 'Mon', value: '9-5' }] });

    const picked = pickOnRampListings([hidden, pending, sponsoredThin, full], 'Tempe')!;
    expect(picked.listings.map((business) => business.id)).toEqual([full.id, sponsoredThin.id]);
    expect(picked.scope).toBe('city');
  });

  it('uses the metro when the city has no listings, and links the metro directory', async () => {
    const { pickOnRampListings } = await import('@/lib/directory-onramp');

    const phoenixArea = pickOnRampListings([biz({ city: 'Phoenix' })], 'Paradise Valley')!;
    expect(phoenixArea.scope).toBe('metro');
    expect(phoenixArea.directoryCity).toBeUndefined();

    const tucsonArea = pickOnRampListings([biz({ city: 'Tucson' })], 'Oro Valley')!;
    expect(tucsonArea.metroLabel?.zh).toBe('土桑地區');
    expect(tucsonArea.directoryCity).toBe('Tucson');
  });

  it('gives no listings without a city or outside the covered metro areas', async () => {
    const { pickOnRampListings } = await import('@/lib/directory-onramp');
    const listings = [biz({ city: 'Phoenix' })];

    expect(pickOnRampListings(listings, undefined)).toBeNull();
    expect(pickOnRampListings(listings, 'Williams')).toBeNull();
    expect(pickOnRampListings(listings, 'Phoenix', { metroAreas: false })).not.toBeNull();
  });

  it('spreads picks across pages with a stable seed from the page slug (#647)', async () => {
    const { pickOnRampListings } = await import('@/lib/directory-onramp');
    const phoenix = Array.from({ length: 12 }, () => biz({ city: 'Phoenix' }));
    const picked = (seed: string, list = phoenix) =>
      pickOnRampListings(list, 'Phoenix', { preferCategory: 'dining', seed })!.listings.map((business) => business.id);

    const castle = picked('mystery-castle');
    expect(castle).toHaveLength(4);
    // The same page always shows the same four, whatever order the listings arrive in.
    expect(picked('mystery-castle')).toEqual(castle);
    expect(picked('mystery-castle', [...phoenix].reverse())).toEqual(castle);
    // Another page in the same city shows a different set.
    const kusama = picked('yayoi-kusama-firefly-infinity-mirror-room');
    expect([...kusama].sort()).not.toEqual([...castle].sort());
    // Across many pages the links reach well beyond four businesses.
    const reached = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].flatMap((slug) => picked(`place-${slug}`)));
    expect(reached.size).toBeGreaterThan(6);
  });

  it('still picks fuller listings first, the same city before the metro, and ignores paid status', async () => {
    const { pickOnRampListings, isFullerListing } = await import('@/lib/directory-onramp');
    const thin = (overrides: Partial<Business> = {}) =>
      biz({ city: 'Phoenix', phone: undefined, website: undefined, shortDescription: { en: '', zh: '' }, ...overrides });
    const fullPhoenix = Array.from({ length: 4 }, () => biz({ city: 'Phoenix' }));
    const thinPhoenix = [thin(), thin(), thin()];
    const fullMesa = [biz({ city: 'Mesa' }), biz({ city: 'Mesa' })];
    expect(thinPhoenix.some(isFullerListing)).toBe(false);

    for (const seed of ['mystery-castle', 'heard-museum', 'place-x', 'place-y']) {
      const ids = pickOnRampListings([...thinPhoenix, ...fullMesa, ...fullPhoenix], 'Phoenix', { seed })!.listings.map(
        (business) => business.id
      );
      expect([...ids].sort()).toEqual(fullPhoenix.map((business) => business.id).sort());
    }

    // With fewer full listings in the city, its thin ones still come before the metro (city first).
    const twoFull = fullPhoenix.slice(0, 2);
    const mixed = pickOnRampListings([...fullMesa, ...thinPhoenix, ...twoFull], 'Phoenix', { seed: 'heard-museum' })!;
    expect(mixed.listings.slice(0, 2).every(isFullerListing)).toBe(true);
    expect(mixed.listings.every((business) => business.city === 'Phoenix')).toBe(true);

    // Marking one listing Sponsored changes nothing about the pick.
    const plain = Array.from({ length: 8 }, () => biz({ city: 'Phoenix' }));
    const paid = plain.map((business, index) => (index === 7 ? { ...business, sponsored: true } : business));
    const order = (list: Business[]) =>
      pickOnRampListings(list, 'Phoenix', { seed: 'mystery-castle' })!.listings.map((business) => business.id);
    expect(order(paid)).toEqual(order(plain));
  });

  it('links only sections with enough public listings', async () => {
    const { pickOnRampSections } = await import('@/lib/directory-onramp');
    const listings = [
      ...[1, 2, 3].map(() => biz()),
      ...[1, 2, 3].map(() => biz({ categorySlug: 'medical' })),
      biz({ categorySlug: 'shopping' }),
      ...[1, 2].map(() => biz({ categorySlug: 'shopping', status: 'suppressed' })),
    ];

    expect(pickOnRampSections(listings)).toEqual(['dining', 'medical']);
  });
});

describe('the directory block', () => {
  it('names the city, shows the cards and links that city in the directory', async () => {
    const { DirectoryOnRamp } = await import('@/components/DirectoryOnRamp');
    const { defaultSiteProfile } = await import('@/lib/site-config');
    const listing = biz();

    const html = renderToStaticMarkup(
      <DirectoryOnRamp
        data={{ kind: 'listings', city: 'Tempe', scope: 'city', listings: [listing], directoryCity: 'Tempe' }}
        locale="zh"
        site={defaultSiteProfile}
      />
    );
    expect(html).toContain('坦佩的商家');
    expect(html).toContain(`href="/zh/business/${listing.slug}"`);
    expect(html).toContain('href="/zh/business?city=Tempe"');
    expect(html).toContain('查看坦佩的所有商家');
  });

  it('says "area" for metro listings and uses plain words only', async () => {
    const { DirectoryOnRamp } = await import('@/components/DirectoryOnRamp');
    const { defaultSiteProfile } = await import('@/lib/site-config');

    const metro = renderToStaticMarkup(
      <DirectoryOnRamp
        data={{
          kind: 'listings',
          city: 'Paradise Valley',
          scope: 'metro',
          metroLabel: { en: 'the Phoenix area', zh: '大鳳凰城地區' },
          listings: [biz({ city: 'Phoenix' })],
        }}
        locale="en"
        site={defaultSiteProfile}
      />
    );
    expect(metro).toContain('Businesses in the Phoenix area');
    expect(metro).toContain('href="/business"');

    const sections = renderToStaticMarkup(
      <DirectoryOnRamp data={{ kind: 'sections', categorySlugs: ['dining', 'shopping'] }} locale="zh" site={defaultSiteProfile} />
    );
    expect(sections).toContain('href="/zh/business/category/dining"');
    expect(sections).toContain('亞洲超市與商店');

    for (const html of [metro, sections]) {
      expect(html).not.toMatch(/精選|Featured|附近|nearby|Sponsored|贊助/);
    }
  });
});

describe('pages that lead into the directory', () => {
  beforeEach(() => {
    state.businesses = [
      ...[1, 2, 3].map(() => biz({ city: 'Phoenix' })),
      ...[1, 2, 3].map(() => biz({ city: 'Phoenix', categorySlug: 'shopping' })),
    ];
  });

  it('a place in a covered city shows that city’s listings; a place elsewhere links the sections', async () => {
    const { HiddenArizonaDetailPageView } = await import('@/views/hidden-arizona');

    const phoenix = renderToStaticMarkup((await HiddenArizonaDetailPageView({ locale: 'en', kind: 'place', slug: 'mystery-castle' }))!);
    expect(phoenix.split('data-testid="directory-onramp"')).toHaveLength(2);
    expect(phoenix).toContain('Businesses in Phoenix');
    expect(phoenix).toContain('href="/business?city=Phoenix"');

    const williams = renderToStaticMarkup((await HiddenArizonaDetailPageView({ locale: 'zh', kind: 'place', slug: 'poozeum' }))!);
    expect(williams.split('data-testid="directory-onramp"')).toHaveLength(2);
    expect(williams).toContain('在商家目錄找餐廳、超市與專業服務');
    expect(williams).not.toContain('附近');
  });

  it('the Hidden Arizona index and a news article each get one block', async () => {
    const [{ HiddenArizonaHubPageView }, { ArticleDetailPageView }] = await Promise.all([
      import('@/views/hidden-arizona'),
      import('@/views/site-pages'),
    ]);

    const hub = renderToStaticMarkup(await HiddenArizonaHubPageView({ locale: 'zh', searchParams: {} }));
    expect(hub.split('data-testid="directory-onramp"')).toHaveLength(2);
    expect(hub).toContain('href="/zh/business/category/dining"');

    // A news-desk story names no businesses of its own, so it gets the block, once.
    const article = renderToStaticMarkup(
      (await ArticleDetailPageView({ locale: 'en', slug: 'black-rock-coffee-bar-lines-up-three-arizona-shops' }))!
    );
    expect(article.split('data-testid="directory-onramp"')).toHaveLength(2);
    expect(article).not.toContain('Trusted providers mentioned in this story');
    expect(article).toContain('href="/business/category/dining"');
  });
});
