import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDirectoryPage } from '@/lib/directory';
import {
  filterBusinessesBySearch,
  normalizeSearchText,
  searchCategorySuggestions,
} from '@/lib/directory-search';
import { siteProfiles } from '@/lib/site-config';
import type { Business } from '@/lib/types';

const site = siteProfiles.arizona;
const context = { cityNamesZh: site.directory.cityNamesZh };

function listing(overrides: Partial<Business> & Pick<Business, 'slug'>): Business {
  return {
    id: overrides.slug,
    name: { en: overrides.slug },
    categorySlug: 'dining',
    city: 'Phoenix',
    region: 'Arizona',
    gallery: [],
    shortDescription: { en: '' },
    description: { en: '' },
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
    lastUpdated: '2026-11-20T00:00:00.000Z',
    hours: [],
    ...overrides,
  };
}

// English-only listings, as most imported ones are: no Chinese text to match.
const listings: Business[] = [
  listing({ slug: 'family-md', categorySlug: 'medical', profession: 'physician', name: { en: 'Lin Family Medicine' }, languages: ['English', 'Mandarin'] }),
  listing({ slug: 'smile-dds', categorySlug: 'medical', name: { en: 'Smile Dental Care' }, city: 'Chandler', languages: ['English', 'Mandarin'] }),
  listing({ slug: 'gilbert-dentist', categorySlug: 'medical', profession: 'dentist', name: { en: 'Gilbert Family Dentistry' }, city: 'Gilbert' }),
  listing({ slug: 'desert-realty', categorySlug: 'real-estate', name: { en: 'Desert River Realty' } }),
  listing({ slug: 'grace-cpa', categorySlug: 'legal-finance', name: { en: 'Grace Chen CPA' }, city: 'Tempe' }),
  listing({ slug: 'tax-service', categorySlug: 'legal-finance', name: { en: 'Worldwide Tax Service' }, city: 'Chandler' }),
  listing({ slug: 'lau-insurance', categorySlug: 'legal-finance', profession: 'insurance', name: { en: 'Lau Agency' } }),
  listing({ slug: 'dai-law', categorySlug: 'legal-finance', name: { en: 'Law Offices of David Dai' }, city: 'Tempe' }),
  listing({ slug: 'hope-school', categorySlug: 'education', name: { en: 'AZ Hope Chinese School' }, city: 'Chandler' }),
  listing({ slug: 'noodle-house', categorySlug: 'dining', name: { en: "Chen's Noodle House", zh: '陳家麵館' }, description: { en: 'Beef noodle soup', zh: '台灣牛肉麵' } }),
];

const slugsFor = (query: string) => filterBusinessesBySearch(listings, query, context).map((business) => business.slug);

describe('Chinese search (#545)', () => {
  it('finds listings for the Chinese words readers type, on English-only listings', () => {
    expect(slugsFor('醫生')).toEqual(['family-md', 'smile-dds', 'gilbert-dentist']);
    expect(slugsFor('醫師')).toEqual(['family-md', 'smile-dds', 'gilbert-dentist']);
    expect(slugsFor('牙醫')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('地產經紀')).toEqual(['desert-realty']);
    expect(slugsFor('房仲')).toEqual(['desert-realty']);
    expect(slugsFor('會計')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('報稅')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('保險')).toEqual(['lau-insurance']);
    expect(slugsFor('律師')).toEqual(['dai-law']);
    expect(slugsFor('中文學校')).toEqual(['hope-school']);
  });

  it('accepts Simplified input', () => {
    expect(normalizeSearchText('医生 会计 地产经纪')).toBe('醫生 會計 地產經紀');
    expect(slugsFor('医生')).toEqual(slugsFor('醫生'));
    expect(slugsFor('会计')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('牙医')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('钱德勒')).toEqual(['smile-dds', 'tax-service', 'hope-school']);
  });

  it('matches Chinese text inside longer text, and names cities and languages in Chinese', () => {
    expect(slugsFor('牛肉麵')).toEqual(['noodle-house']);
    expect(slugsFor('牛肉面')).toEqual(['noodle-house']);
    expect(slugsFor('錢德勒')).toEqual(['smile-dds', 'tax-service', 'hope-school']);
    // Known terms run together must all match: Mandarin AND dentist.
    expect(slugsFor('國語牙醫')).toEqual(['smile-dds']);
    expect(slugsFor('國語 醫生')).toEqual(['family-md', 'smile-dds']);
    // Words between known terms do not block a match.
    expect(slugsFor('找好的會計師')).toEqual(['grace-cpa', 'tax-service']);
    expect(slugsFor('牙醫 吉爾伯特')).toEqual(['gilbert-dentist']);
  });

  it('keeps English search working, plurals included', () => {
    expect(slugsFor('dentist')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('dentists')).toEqual(['smile-dds', 'gilbert-dentist']);
    expect(slugsFor('noodle')).toEqual(['noodle-house']);
    expect(slugsFor('lawyer')).toEqual(['dai-law']);
    // Start of a word only: "vice" does not find "Service".
    expect(slugsFor('vice')).toEqual([]);
    expect(slugsFor('zzz')).toEqual([]);
    expect(slugsFor('   ')).toHaveLength(listings.length);
  });

  it('names the category pages a query points at', () => {
    expect(searchCategorySuggestions('牙醫', context)).toEqual(['medical']);
    expect(searchCategorySuggestions('房仲', context)).toEqual(['real-estate']);
    expect(searchCategorySuggestions('會計', context)).toEqual(['legal-finance']);
    expect(searchCategorySuggestions('牛肉麵', context)).toEqual([]);
  });
});

describe('directory page search (#545)', () => {
  it('returns results for Chinese queries on the directory listings', async () => {
    for (const query of ['醫生', '地產經紀', '會計', '牙醫', '医生', '会计']) {
      const page = await getDirectoryPage({ q: query }, 1, 24, { site });
      expect(page.totalCount, query).toBeGreaterThan(0);
    }
  });
});

describe('search against Supabase (#545)', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/supabase');
    vi.resetModules();
  });

  it('loads listings without the query and filters them in code', async () => {
    const env = process.env as Record<string, string | undefined>;
    const originalNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    const calls: string[] = [];
    const row = (slug: string, category: string, name: string) => ({
      id: slug,
      slug,
      name_en: name,
      name_zh_tw: null,
      city: 'Phoenix',
      status: 'live',
      phone: '602-800-1234',
      address: '1 Main St',
      description_en: name,
      languages: ['English'],
      category: { slug: category },
    });
    const rows = [row('desert-realty', 'real-estate', 'Desert River Realty'), row('noodles', 'dining', 'Noodle House')];
    const query = {
      then(resolve: (value: unknown) => unknown) {
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    } as Record<string, unknown>;
    for (const method of ['contains', 'eq', 'gte', 'ilike', 'in', 'limit', 'neq', 'order', 'overlaps', 'textSearch']) {
      query[method] = (...args: unknown[]) => {
        calls.push(`${method}:${JSON.stringify(args)}`);
        return query;
      };
    }
    vi.resetModules();
    vi.doMock('@/lib/supabase', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/supabase')>()),
      getSupabaseClient: () => ({ from: () => ({ select: () => query }) }),
      getSupabaseServiceClient: () => null,
      isSupabaseConfigured: () => true,
      isSupabaseServiceConfigured: () => false,
    }));

    try {
      const directory = await import('@/lib/directory');
      const results = await directory.getDirectoryBusinesses({ q: '房仲' }, { site });

      expect(results.map((business) => business.slug)).toEqual(['desert-realty']);
      expect(calls.some((call) => call.startsWith('textSearch'))).toBe(false);
      expect(calls.join('\n')).not.toContain('房仲');
    } finally {
      env.NODE_ENV = originalNodeEnv;
    }
  });
});
