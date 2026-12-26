import { describe, expect, it } from 'vitest';

import {
  getBusinessDirectionsUrl,
  getBusinessHoursPreview,
  getBusinessHoursTodayLabel,
  getBusinessMenuUrl,
  getBusinessServiceHighlights,
} from '@/lib/business-display';
import type { Business } from '@/lib/types';

function businessFixture(overrides: Partial<Business> = {}): Business {
  return {
    id: 'biz-test',
    slug: 'golden-wok-chandler',
    name: { en: 'Golden Wok' },
    categorySlug: 'dining',
    city: 'Chandler',
    region: 'Greater Phoenix',
    address: '123 W Main St, Chandler, AZ 85225',
    serviceAreaText: undefined,
    phone: '(480) 999-0000',
    email: 'hello@goldenwok.com',
    website: 'https://www.goldenwok.com/menu',
    menuUrl: undefined,
    heroImage: undefined,
    gallery: [],
    shortDescription: { en: 'Order Chinese online for takeout and delivery.' },
    description: { en: 'Browse our menu and order online for pickup or delivery in Chandler.' },
    services: [],
    languages: ['English'],
    searchAliases: ['golden wok menu', 'chandler chinese takeout'],
    verified: true,
    bilingual: false,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    ownerProfileSlug: undefined,
    rating: 4.6,
    reviewCount: 148,
    priceRange: '$$',
    lastUpdated: '2026-04-15T00:00:00.000Z',
    status: 'live',
    verificationState: 'editor_verified',
    hours: [
      { label: 'Monday, Tuesday', value: '10:30:00 - 21:00:00' },
      { label: 'Friday, Saturday', value: '10:30:00 - 21:30:00' },
      { label: 'Sunday', value: '11:30:00 - 21:00:00' },
    ],
    coordinates: {
      lat: 33.3029,
      lng: -111.8413,
    },
    ...overrides,
  };
}

describe('business display helpers', () => {
  it('builds compact hours previews with a remaining count', () => {
    expect(getBusinessHoursPreview(businessFixture().hours, 'en')).toEqual({
      items: ['Monday, Tuesday: 10:30 AM - 9:00 PM', 'Friday, Saturday: 10:30 AM - 9:30 PM'],
      remainingCount: 1,
    });
  });

  it('prefers explicit or detectable menu links for dining businesses', () => {
    expect(getBusinessMenuUrl(businessFixture())).toBe('https://www.goldenwok.com/menu');
    expect(
      getBusinessMenuUrl(
        businessFixture({
          categorySlug: 'medical',
          website: 'https://exampleclinic.com',
          shortDescription: { en: 'Primary care clinic' },
          description: { en: 'Appointments available' },
          searchAliases: [],
        })
      )
    ).toBeUndefined();
  });

  it.each(['Arizona', 'AZ'])('uses the published suite before any stored point in %s', (state) => {
    const address = '123 Main St #7 & 8, Mesa, AZ 85210';
    const url = getBusinessDirectionsUrl(businessFixture({ address: '  ' + address + ' ' }), state);
    expect(new URL(url!).searchParams.get('destination')).toBe(address);
    expect(new URL(url!).searchParams.size).toBe(2);
  });

  it.each([undefined, '', '  ', 'Chandler', 'East Valley', 'P.O. Box 345', 'Post Office Box 23'])(
    'omits an Arizona route without a visit address (%s) even with a point',
    (address) => {
      expect(getBusinessDirectionsUrl(businessFixture({ address, serviceAreaText: 'East Valley' }))).toBeUndefined();
    }
  );

  it('preserves precise coordinate directions outside Arizona', () => {
    expect(getBusinessDirectionsUrl(businessFixture(), 'TX')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=33.3029%2C-111.8413'
    );
  });

  it('uses the provided state label for service-area directions links', () => {
    const url = getBusinessDirectionsUrl(
      businessFixture({
        name: { en: 'Chinese Society of Austin' },
        city: 'Austin',
        address: undefined,
        serviceAreaText: 'Greater Austin and surrounding Central Texas communities',
        coordinates: undefined,
      }),
      'TX'
    );

    expect(decodeURIComponent(url ?? '')).toContain(
      'Chinese Society of Austin Austin TX Greater Austin and surrounding Central Texas communities'
    );
    expect(decodeURIComponent(url ?? '')).not.toContain('Arizona');
  });

  it('derives useful service highlights from structured and descriptive content', () => {
    expect(
      getBusinessServiceHighlights(
        businessFixture({
          services: [
            { en: 'golden wok chandler' },
            { en: 'chandler chinese delivery' },
            { en: 'Family dinner catering' },
          ],
        }),
        'en'
      )
    ).toEqual(['Family Dinner Catering', 'Online ordering', 'Delivery']);
  });

  it('never shows a service label cut down to a fragment', () => {
    const highlights = (business: Partial<Business>) => getBusinessServiceHighlights(businessFixture(business), 'en');

    expect(highlights({ categorySlug: 'legal-finance', services: [{ en: 'Finance and practical support' }] })).not.toContain(
      'And Practical Support'
    );
    expect(highlights({ categorySlug: 'medical', services: [{ en: 'Health and medical support' }] })).not.toContain(
      'Health And Support'
    );
    expect(highlights({ categorySlug: 'real-estate', services: [{ en: 'Chinese-Speaking Realtor' }] })).not.toContain(
      'Speaking Realtor'
    );
    expect(highlights({ services: [{ en: 'Located in Mekong Plaza' }] })).toContain('Located in Mekong Plaza');
  });
});

describe('wording for whether a listing is open right now (#649)', () => {
  it("says open now, followed by today's hours", () => {
    const today = { state: 'open' as const, todayValues: ['11:00 - 21:00'] };

    expect(getBusinessHoursTodayLabel(today, 'en')).toEqual({
      state: 'open',
      status: 'Open now',
      detail: 'Today 11:00 AM - 9:00 PM',
    });
    expect(getBusinessHoursTodayLabel(today, 'zh')).toEqual({
      state: 'open',
      status: '營業中',
      detail: '今天 11:00 - 21:00',
    });
  });

  it("says closed now, followed by today's hours, outside those hours", () => {
    const today = { state: 'closed' as const, todayValues: ['11:00 - 21:00'] };

    expect(getBusinessHoursTodayLabel(today, 'en')).toEqual({
      state: 'closed',
      status: 'Closed now',
      detail: 'Today 11:00 AM - 9:00 PM',
    });
    expect(getBusinessHoursTodayLabel(today, 'zh')).toEqual({
      state: 'closed',
      status: '休息中',
      detail: '今天 11:00 - 21:00',
    });
  });

  it('lists lunch and dinner when today has separate rows (#651)', () => {
    const today = { state: 'open' as const, todayValues: ['11:30 - 15:00', '17:00 - 21:30', '22:00 - 00:30'] };

    expect(getBusinessHoursTodayLabel(today, 'en')?.detail).toBe(
      'Today 11:30 AM - 3:00 PM, 5:00 PM - 9:30 PM, 10:00 PM - 12:30 AM'
    );
    expect(getBusinessHoursTodayLabel(today, 'zh')?.detail).toBe('今天 11:30 - 15:00、17:00 - 21:30、22:00 - 00:30');
  });

  it('says closed today once on a closed day', () => {
    const today = { state: 'closed' as const, todayValues: ['Closed'] };

    expect(getBusinessHoursTodayLabel(today, 'en')).toEqual({ state: 'closed', status: 'Closed today' });
    expect(getBusinessHoursTodayLabel(today, 'zh')).toEqual({ state: 'closed', status: '今天休息' });
  });

  it("leaves out today's row when the place is still open from last night on its closed day", () => {
    const label = getBusinessHoursTodayLabel({ state: 'open', todayValues: ['Closed'] }, 'en');

    expect(label?.status).toBe('Open now');
    expect(label?.detail).toBeUndefined();
  });

  it('says only open now when today has no row', () => {
    const label = getBusinessHoursTodayLabel({ state: 'open', todayValues: [] }, 'zh');

    expect(label?.status).toBe('營業中');
    expect(label?.detail).toBeUndefined();
  });

  it('gives nothing when today cannot be read', () => {
    expect(getBusinessHoursTodayLabel(undefined, 'en')).toBeUndefined();
  });
});
