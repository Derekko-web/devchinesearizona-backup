import { PostgrestClient } from '@supabase/postgrest-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getDirectoryBusinesses,
  getDirectoryBusinessBySlug,
  getDirectoryFilterOptions,
  getDirectoryPage,
  type DirectoryBusinessRow,
} from '@/lib/directory';
import { directoryCacheSize, invalidateDirectoryCache } from '@/lib/directory-cache';
import { getLinkableCategorySlugs } from '@/lib/metro-categories';
import { defaultSiteProfile as site } from '@/lib/site-config';
import type { Business } from '@/lib/types';

const { getClient, attachAds, attachPlans } = vi.hoisted(() => ({
  getClient: vi.fn(), attachAds: vi.fn(), attachPlans: vi.fn(),
}));
vi.mock('@/lib/directory-database', () => ({ getDataServiceClient: getClient, getPublicDataClient: getClient }));
vi.mock('@/lib/directory-ads', () => ({ attachActiveDirectoryAdCampaigns: attachAds }));
vi.mock('@/lib/listing-plans', () => ({ attachActiveListingPlans: attachPlans }));

const category = { slug: 'medical', name_en: 'Medical', description_en: 'Medical services', icon: 'heart' } as const;
function row(slug: string, overrides: Partial<DirectoryBusinessRow> = {}): DirectoryBusinessRow {
  return {
    id: slug, slug, name_en: slug, category, city: 'Mesa', address: '10 Test Street',
    phone: '480-222-0100', status: 'live', verification_state: 'unverified',
    ...overrides,
  };
}

const reads: URLSearchParams[] = [];
let rows: DirectoryBusinessRow[];
let unavailable: boolean;
const slugs = (items: Business[]) => items.map((item) => item.slug);

beforeEach(() => {
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('DIRECTORY_CACHE_TTL_MS', '60000');
  invalidateDirectoryCache();
  reads.length = 0;
  unavailable = false;
  rows = [
    row('alpha-clinic', { description_en: 'Appointments available during the week. '.repeat(6) }),
    row('west-clinic', { description_zh_tw: '診所提供中文服務。' }),
    row('zeta-clinic'),
  ];

  // Exercise the real query builder, with every request handled in memory.
  const client = new PostgrestClient('http://localhost', {
    fetch: async (input) => {
      const { pathname, searchParams: query } = new URL(String(input));
      if (pathname === '/business_categories') return Response.json([category]);
      reads.push(query);
      if (unavailable) return Response.json({ message: 'over quota', code: 'PGRST000' }, { status: 403 });
      const slug = query.get('slug');
      if (slug?.startsWith('in.')) return Response.json([]);
      if (slug?.startsWith('eq.')) return Response.json(rows.filter((item) => item.slug === slug.slice(3)));
      const matching = rows.filter((item) =>
        (!query.has('city') || query.get('city') === 'ilike.' + item.city) &&
        (!query.has('status') || query.get('status') === 'eq.' + item.status) &&
        slug !== 'neq.' + item.slug
      );
      return Response.json(matching.slice(0, Number(query.get('limit'))));
    },
  });
  getClient.mockReturnValue(client);
  attachPlans.mockImplementation(async (items: Business[]) => items);
  attachAds.mockImplementation(async (items: Business[]) => items.map((business) =>
    business.slug !== 'zeta-clinic' ? business : {
      ...business,
      activeDirectoryAdCampaign: {
        id: 'placement', ownerProfileId: 'private-owner', budgetCents: 9000,
        remainingBudgetCents: 5000, startsAt: '2026-01-01T00:00:00.000Z',
      },
    }
  ));
});

afterEach(() => {
  invalidateDirectoryCache();
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('shared public directory rows', () => {
  it('shares one bounded load across concurrent navigation, filters, both languages, search and paid ordering', async () => {
    const [links, options, english, chinese, promoted, search] = await Promise.all([
      getLinkableCategorySlugs(site),
      getDirectoryFilterOptions(site),
      getDirectoryPage({}, 1, 24, { locale: 'en', site }),
      getDirectoryPage({ sort: 'featured' }, 1, 24, { locale: 'zh' }),
      getDirectoryPage({ sort: 'featured' }, 1, 24, { usePaidPromotion: true, locale: 'en' }),
      getDirectoryPage({ q: 'alpha' }),
    ]);
    expect(links).toContain('medical');
    expect(options.categoryCounts).toEqual({ medical: 3 });
    expect(options.payments).toEqual([]);
    expect(options.mappedCities).toEqual([]);
    expect(english.businesses[0].slug).toBe('alpha-clinic');
    expect(chinese.businesses[0].slug).toBe('west-clinic');
    expect(promoted.businesses[0].slug).toBe('zeta-clinic');
    expect(promoted.businesses[0].activeDirectoryAdCampaign).toEqual({
      id: 'placement', remainingBudgetCents: 5000, startsAt: '2026-01-01T00:00:00.000Z',
    });
    expect(slugs(search.businesses)).toEqual(['alpha-clinic']);
    english.businesses.length = 0;
    expect((await getDirectoryPage()).totalCount).toBe(3);
    expect(reads).toHaveLength(1);
    expect(reads[0].get('limit')).toBe('1000');
    expect(reads[0].get('status')).toBe('eq.live');
    expect(reads[0].toString()).not.toContain('alpha');
    expect(attachAds).toHaveBeenCalledTimes(1);
    expect(attachPlans).toHaveBeenCalledTimes(1);
  });

  it('preserves database filters before the cap and keeps different orderings and exclusions separate', async () => {
    rows = Array.from({ length: 1000 }, (_, i) => row('clinic-' + i));
    rows.push(row('beyond-cap', { city: 'Tempe', languages: ['Mandarin'], accepts_wechat_pay: true }));
    expect((await getDirectoryPage()).totalCount).toBe(1000);
    const choices = await getDirectoryFilterOptions(site);
    expect(choices.payments).toContain('wechat-pay');
    expect(choices.mappedCities).toBeUndefined();
    expect(reads[1].get('slug')).toMatch(/^in\./);
    const filters = { city: 'Tempe', language: 'Mandarin', category: 'medical', payment: 'wechat-pay' } as const;
    const page = await getDirectoryPage(filters);
    expect(slugs(page.businesses)).toEqual(['beyond-cap']);
    expect(Object.fromEntries(reads[2])).toMatchObject({
      city: 'ilike.Tempe', languages: 'cs.{Mandarin}', 'category.slug': 'eq.medical',
      accepts_wechat_pay: 'eq.true', limit: '1000',
    });
    await getDirectoryPage({ ...filters, q: 'beyond' }, 1, 24, { locale: 'zh' });
    expect(reads).toHaveLength(3);
    await getDirectoryPage({ ...filters, sort: 'alphabetical' });
    await getDirectoryPage({ ...filters, sort: 'newest' });
    await getDirectoryPage(filters, 1, 24, { excludeSlug: 'beyond-cap' });
    expect(reads[3].get('order')).toBe('name_en.asc,slug.asc');
    expect(reads[4].get('order')).toBe('last_updated.desc.nullslast,slug.asc');
    expect(reads[5].get('slug')).toBe('neq.beyond-cap');
  });

  it('centers map order on matching pins across pages without new reads or losing unmapped entries', async () => {
    rows = [
      row('lotus-west', { lat: '33.40', lng: '-111.80' }),
      row('lotus-center', { lat: 33.41, lng: -111.8 }),
      row('lotus-east', { lat: 33.45, lng: -111.8 }),
      row('lotus-office'),
      row('unrelated', { lat: 35, lng: -111.8 }),
    ];
    const filters = { city: 'Mesa', q: 'lotus', sort: 'distance' } as const;
    const first = await getDirectoryPage(filters, 1, 2, { site });
    const second = await getDirectoryPage(filters, 2, 2, { site });
    expect([first.mappedCount, second.mappedCount, first.totalCount]).toEqual([3, 3, 4]);
    expect(slugs([...first.businesses, ...second.businesses])).toEqual([
      'lotus-center', 'lotus-west', 'lotus-east', 'lotus-office',
    ]);
    expect((await getDirectoryPage({ ...filters, q: 'office' })).mappedCount).toBe(0);
    expect((await getDirectoryPage({ ...filters, q: 'west' })).mappedCount).toBe(1);
    expect(reads).toHaveLength(1);
  });

  it('does not turn partial or invalid map coordinates into points at zero', async () => {
    rows = [
      row('missing', { lng: 1 }), row('blank', { lat: ' ', lng: 11 }), row('bogus', { lat: 21, lng: 'unknown' }),
      row('invalid-lat', { lat: 100, lng: 33 }), row('invalid-lng', { lat: 33, lng: -181 }),
      row('null-island', { lat: 0, lng: 0 }), row('real', { city: 'Phoenix', lat: 33.4, lng: -112 }),
    ];
    const options = await getDirectoryFilterOptions(site);
    expect(options.mappedCities).toEqual(['Phoenix']);
    expect((await getDirectoryPage({})).mappedCount).toBe(1);
    expect(reads).toHaveLength(1);
  });

  it('puts missing and invalid dates after real dates in every input order', async () => {
    const a = row('a', { last_updated: '2026-01-01T00:00:00Z' });
    const b = row('b', { last_updated: 'unknown' });
    const c = row('c', { last_updated: '2026-02-01T00:00:00Z' });
    const d = row('d', { last_updated: null });
    const e = row('e', { last_updated: '' });
    for (const input of [[a, b, c, d, e], [c, a, b, e, d], [d, e, b, c, a]]) {
      rows = input;
      invalidateDirectoryCache();
      const page = await getDirectoryPage({ city: 'Mesa', sort: 'newest' }, 1, 10, { site });
      expect(slugs(page.businesses)).toEqual(['c', 'a', 'b', 'd', 'e']);
    }
  });

  it.each(['en', 'zh'] as const)('keeps tied branches on the same pages for %s regardless of input order', async (locale) => {
    const shared = { name_en: 'Neighbourhood Clinic', last_updated: '2026-01-01T00:00:00Z' };
    rows = [
      row('branch-c', shared),
      row('branch-a', shared),
      row('branch-b', { ...shared, lat: 33.42, lng: -111.8 }),
    ];
    for (const sort of ['featured', 'alphabetical', 'newest', 'distance'] as const) {
      for (const input of [rows, [...rows].reverse()]) {
        rows = input;
        invalidateDirectoryCache();
        const filters = { city: 'Mesa', sort };
        const first = await getDirectoryPage(filters, 1, 2, { locale, site });
        const second = await getDirectoryPage(filters, 2, 2, { locale, site });
        expect(slugs([...first.businesses, ...second.businesses])).toEqual(sort === 'distance'
          ? ['branch-b', 'branch-a', 'branch-c']
          : ['branch-a', 'branch-b', 'branch-c']);
      }
    }
  });

  it('never caches staff lists, private details or withdrawn listings, even on a public miss', async () => {
    rows = [row('private', { status: 'pending_review', owner_profile: { slug: 'private-owner' } }), row('bido-cafe')];
    expect(await getDirectoryBusinesses({}, { includeNonPublic: true })).toHaveLength(2);
    expect((await getDirectoryBusinessBySlug('private', { includeNonPublic: true }))?.ownerProfileSlug).toBe('private-owner');
    expect(await getDirectoryBusinessBySlug('private')).toBeUndefined();
    expect(await getDirectoryBusinessBySlug('bido-cafe')).toBeUndefined();
    expect(directoryCacheSize()).toBe(0);
    expect((await getDirectoryPage()).totalCount).toBe(0);
    expect(attachAds.mock.calls.at(-1)?.[0]).toEqual([]);
    rows = [row('private')];
    expect((await getDirectoryBusinessBySlug('private'))?.status).toBe('live');
    rows = [row('private', { status: 'suppressed' })];
    expect((await getDirectoryBusinessBySlug('private', { includeNonPublic: true }))?.status).toBe('suppressed');
    invalidateDirectoryCache();
    expect(await getDirectoryBusinessBySlug('private')).toBeUndefined();
  });

  it('rechecks open hours between cache hits and refetches after writes or expiry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-01T17:59:59Z'));
    rows = [row('timed', { hours_json: [{ label: 'Monday', value: '09:00 - 11:00' }] })];
    expect((await getDirectoryPage({ businessStatus: 'open_now' })).totalCount).toBe(1);
    vi.setSystemTime(Date.now() + 2000);
    expect((await getDirectoryPage({ businessStatus: 'open_now' })).totalCount).toBe(0);
    expect((await getDirectoryPage({ businessStatus: 'closed_now' })).totalCount).toBe(1);
    expect(reads).toHaveLength(1);
    rows = [row('edited')];
    invalidateDirectoryCache();
    expect(slugs((await getDirectoryPage()).businesses)).toEqual(['edited']);
    rows = [];
    vi.setSystemTime(Date.now() + 60_001);
    expect((await getDirectoryPage()).totalCount).toBe(0);
    expect(reads).toHaveLength(3);
  });

  it('shares an in-flight failure, never caches the outage, and retries on the next read', async () => {
    unavailable = true;
    const pages = await Promise.all([getDirectoryPage(), getDirectoryPage({ q: 'clinic' })]);
    expect(pages.map((page) => page.totalCount)).toEqual([0, 0]);
    expect(reads).toHaveLength(1);
    expect(directoryCacheSize()).toBe(0);
    unavailable = false;
    expect((await getDirectoryPage()).totalCount).toBe(3);
    expect(reads).toHaveLength(2);
  });
});
