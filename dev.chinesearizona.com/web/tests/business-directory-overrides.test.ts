import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { applyBusinessDirectoryOverride, directoryEditorialHolds } from '@/lib/business-directory-overrides';
import type { Business } from '@/lib/types';

function businessFixture(slug: string, overrides: Partial<Business> = {}): Business {
  return {
    id: slug,
    slug,
    name: { en: 'Fixture Business' },
    categorySlug: 'dining',
    city: 'Phoenix',
    region: 'Greater Phoenix',
    address: '123 Example St, Phoenix, AZ 85001',
    serviceAreaText: undefined,
    phone: '(602) 555-0100',
    email: undefined,
    website: 'https://example.com',
    heroImage: undefined,
    gallery: [],
    shortDescription: { en: 'Chinese dining listing sourced from the AZ AANHPI Directory.' },
    description: { en: 'Listed in the Chinese section of the AZ AANHPI Directory for Phoenix, Arizona.' },
    services: [],
    languages: ['English'],
    searchAliases: [],
    verified: true,
    bilingual: false,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    ownerProfileSlug: undefined,
    rating: 4.2,
    reviewCount: 100,
    lastUpdated: '2026-04-21T00:00:00.000Z',
    status: 'live',
    verificationState: 'editor_verified',
    hours: [],
    coordinates: undefined,
    ...overrides,
  };
}

describe('business directory overrides', () => {
  it('replaces placeholder directory copy and unsafe website links with source-backed overrides', () => {
    const updated = applyBusinessDirectoryOverride(
      businessFixture('great-wall-cuisine-phoenix', {
        website: 'https://greatwallcuisineaz.com/',
      })
    );

    expect(updated.shortDescription.en).toContain('dim sum');
    expect(updated.description.en).toContain('Camelback Road');
    expect(updated.website).toBe('https://greatwallaz.kwickmenu.com/');
  });

  it('does not surface disputed claims or vendor phone numbers', () => {
    for (const slug of ['bido-cafe', '81-hong-kong-cafe-tucson', 'china-magic-noodle-house-chandler']) {
      expect(applyBusinessDirectoryOverride(businessFixture(slug)).status).toBe('suppressed');
    }
    expect(applyBusinessDirectoryOverride(businessFixture('great-wall-cuisine-phoenix', { status: 'suppressed' })).status)
      .toBe('suppressed');
  });

  it('honors a later bilingual review without reintroducing a blocked URL', () => {
    const before = businessFixture('great-wall-cuisine-phoenix', {
      website: 'https://greatwallcuisineaz.com/',
      shortDescription: { en: 'Phoenix restaurant', zh: '鳳凰城餐廳' },
      description: { en: 'Call for current hours.', zh: '請致電確認營業時間。' },
    });
    const updated = applyBusinessDirectoryOverride(before);
    expect(updated.shortDescription).toEqual(before.shortDescription);
    expect(updated.description).toEqual(before.description);
    expect(updated.website).toBe('https://greatwallaz.kwickmenu.com/');
  });

  it('applies identical editorial holds to SQL import, export and rendered pages', () => {
    const expected = [...directoryEditorialHolds].sort();
    expect(new Set(expected).size).toBe(expected.length);
    for (const slug of expected) {
      expect(applyBusinessDirectoryOverride(businessFixture(slug)).status).toBe('suppressed');
    }
    for (const [file, start] of [['intake.sql', "r->>'slug' in ("], ['export-public.sql', 'b.slug not in (']]) {
      const sql = readFileSync('scripts/directory/' + file, 'utf8');
      const list = sql.split(start)[1].split(')')[0];
      expect(Array.from(list.matchAll(/'([^']+)'/g), (match) => match[1]).sort()).toEqual(expected);
    }
  });

  it('suppresses closed listings on every public surface', () => {
    const updated = applyBusinessDirectoryOverride(
      businessFixture('china-village-phoenix', {
        website: 'https://chinavillagerestaurantaz.business.site/',
      })
    );

    expect(updated.status).toBe('suppressed');
    expect(updated.website).toBeUndefined();
    expect(updated.description.en).toContain('closed');
  });
});
