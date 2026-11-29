import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Owners edit phone, website, opening hours and descriptions from the
// dashboard (#576).

// A complete request body: every save sends every field (#586).
function fullBody(overrides: Record<string, unknown> = {}) {
  return {
    phone: '',
    website: '',
    address: '',
    hoursText: '',
    shortDescription: { en: '', zh: '' },
    description: { en: '', zh: '' },
    ...overrides,
  };
}

describe('business basics input', () => {
  it('reads opening hours as "Day: hours" lines, keeping times like 9:00 intact', async () => {
    const { formatHoursText, parseHoursText } = await import('@/lib/business-basics');
    const hours = parseHoursText('Monday - Friday: 9:00 - 17:00\n\n  Sunday: Closed  ', 'en');

    expect(hours).toEqual([
      { label: 'Monday - Friday', value: '9:00 - 17:00' },
      { label: 'Sunday', value: 'Closed' },
    ]);
    expect(formatHoursText(hours)).toBe('Monday - Friday: 9:00 - 17:00\nSunday: Closed');
    expect(parseHoursText('', 'en')).toEqual([]);
    expect(() => parseHoursText('Monday 9-5', 'en')).toThrow('This line needs fixing: Monday 9-5');
    expect(() => parseHoursText('週一 9-5', 'zh')).toThrow('這一行需要修正：週一 9-5');
    expect(() => parseHoursText(Array.from({ length: 15 }, (_, i) => `Day ${i}: Open`).join('\n'), 'en')).toThrow('14 lines');
  });

  it('adds https:// to a website and rejects anything that is not a web address', async () => {
    const { normalizeWebsite } = await import('@/lib/business-basics');

    expect(normalizeWebsite('www.lotusdental.com', 'en')).toBe('https://www.lotusdental.com/');
    expect(normalizeWebsite(' http://lotus.com/about ', 'en')).toBe('http://lotus.com/about');
    expect(normalizeWebsite('', 'en')).toBeNull();
    expect(() => normalizeWebsite('javascript:alert(1)', 'en')).toThrow('valid website');
    expect(() => normalizeWebsite('not a site', 'zh')).toThrow('請輸入有效的網站網址');
  });

  it('accepts real phone numbers only', async () => {
    const { normalizePhone } = await import('@/lib/business-basics');

    expect(normalizePhone(' (480) 555-0100 ', 'en')).toBe('(480) 555-0100');
    expect(normalizePhone('+1 480.555.0100 x12', 'en')).toBe('+1 480.555.0100 x12');
    expect(normalizePhone('', 'en')).toBeNull();
    expect(() => normalizePhone('call me', 'en')).toThrow('phone number');
    expect(() => normalizePhone('123', 'en')).toThrow('phone number');
  });

  it('strips tags and control characters but keeps a lone "<"', async () => {
    const { parseBusinessBasics, stripMarkup } = await import('@/lib/business-basics');

    expect(stripMarkup('<b>Open</b> late<script>alert(1)</script><!-- x -->\u0007')).toBe('Open latealert(1)');
    expect(stripMarkup('Cleanings under < $50')).toBe('Cleanings under < $50');
    expect(
      parseBusinessBasics(
        fullBody({
          address: '<i>180 S Arizona Ave</i>',
          hoursText: '<b>Sunday</b>: Closed',
          description: { en: '<a href="x">Hi</a>', zh: '' },
        }),
        'en'
      )
    ).toMatchObject({ address: '180 S Arizona Ave', hours: [{ label: 'Sunday', value: 'Closed' }], description: { en: 'Hi' } });
  });

  it('rejects a request that leaves out any field, instead of saving it as empty (#586)', async () => {
    const { missingBasicsKeys, parseBusinessBasics } = await import('@/lib/business-basics');

    expect(missingBasicsKeys(fullBody())).toEqual([]);
    const { hoursText: _hours, ...noHours } = fullBody();
    void _hours;
    expect(missingBasicsKeys(noHours)).toEqual(['hoursText']);
    expect(missingBasicsKeys(fullBody({ description: { en: 'About' } }))).toEqual(['description.zh']);
    expect(missingBasicsKeys({})).toEqual([
      'phone',
      'website',
      'address',
      'hoursText',
      'shortDescription.en',
      'shortDescription.zh',
      'description.en',
      'description.zh',
    ]);
    expect(() => parseBusinessBasics(noHours, 'en')).toThrow('Some listing details were missing, so nothing was saved.');
    expect(() => parseBusinessBasics({}, 'zh')).toThrow('部分商家資料沒有送出');
  });

  it('stores a description with a closing script tag as plain text (#586)', async () => {
    const { parseBusinessBasics } = await import('@/lib/business-basics');
    const basics = parseBusinessBasics(
      fullBody({
        description: { en: 'Great care.</script><script>alert(1)</script>', zh: '服務很好</script' },
        shortDescription: { en: 'Open late </SCRIPT >', zh: '' },
      }),
      'en'
    );

    expect(basics.description).toEqual({ en: 'Great care.alert(1)', zh: '服務很好/script' });
    expect(basics.shortDescription.en).toBe('Open late');
    for (const value of [basics.description.en, basics.description.zh, basics.shortDescription.en]) {
      expect(value).not.toMatch(/<\/?script/i);
      expect(value).not.toContain('<');
    }
  });

  it('limits description lengths', async () => {
    const { parseBusinessBasics, SHORT_DESCRIPTION_MAX } = await import('@/lib/business-basics');
    const basics = parseBusinessBasics(
      fullBody({ phone: '480-555-0100', shortDescription: { en: ' Dentist ', zh: '牙醫' }, description: { en: 'About', zh: '' } }),
      'en'
    );

    expect(basics).toEqual({
      phone: '480-555-0100',
      website: null,
      address: null,
      hours: [],
      shortDescription: { en: 'Dentist', zh: '牙醫' },
      description: { en: 'About', zh: '' },
    });
    expect(() =>
      parseBusinessBasics(fullBody({ shortDescription: { en: 'x'.repeat(SHORT_DESCRIPTION_MAX + 1), zh: '' } }), 'en')
    ).toThrow('The English summary is too long');
  });
});

type Update = { table: string; values: Record<string, unknown>; id?: unknown };
type Insert = { table: string; values: Record<string, unknown> };

const storedListing = {
  id: 'b-1',
  slug: 'lotus-dental',
  owner_profile_id: 'p-1',
  phone: '(480) 555-0199',
  website: 'https://lotusdental.com/',
  address: '100 W Main St, Mesa, AZ 85201',
  hours_json: [{ label: 'Monday - Friday', value: '9:00 - 17:00' }],
  short_description_en: 'Family dentist in Chandler',
  short_description_zh_tw: '錢德勒家庭牙醫',
  description_en: 'We speak Mandarin.',
  description_zh_tw: null,
};

function fakeDb(
  listing: Record<string, unknown> | null,
  options: { logError?: { message: string } } = {}
) {
  const updates: Update[] = [];
  const inserts: Insert[] = [];
  return {
    updates,
    inserts,
    client: {
      from(table: string) {
        const builder: Record<string, unknown> = {};
        let pending: Update | null = null;
        builder.select = () => builder;
        builder.eq = (_column: string, value: unknown) => {
          if (pending) {
            pending.id = value;
            updates.push(pending);
            return Promise.resolve({ error: null });
          }
          return builder;
        };
        builder.maybeSingle = () => Promise.resolve({ data: listing, error: null });
        builder.update = (values: Record<string, unknown>) => {
          pending = { table, values };
          return builder;
        };
        builder.insert = (values: Record<string, unknown>) => {
          inserts.push({ table, values });
          return Promise.resolve({ error: options.logError ?? null });
        };
        return builder;
      },
    },
  };
}

async function loadRoute(options: { profile?: { id: string; role: string } | null; db?: ReturnType<typeof fakeDb> }) {
  vi.resetModules();
  const db = options.db ?? fakeDb(storedListing);
  vi.doMock('@/lib/api-auth', () => ({
    requireApiUser: vi.fn(async () =>
      options.profile === null
        ? { response: new Response(JSON.stringify({ message: 'Sign in' }), { status: 401 }) }
        : { response: null, profile: options.profile ?? { id: 'p-1', role: 'business_owner' } }
    ),
    withApiAuthSession: (response: Response) => response,
  }));
  vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
  vi.doMock('@/lib/supabase', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/supabase')>()),
    getSupabaseServiceClient: () => db.client,
  }));
  vi.doMock('@/lib/directory-cache', () => ({ invalidateDirectoryCache: vi.fn() }));
  const route = await import('@/app/api/directory/businesses/[slug]/basics/route');
  return { PATCH: route.PATCH, db };
}

function patch(body: unknown, locale = 'en') {
  return new NextRequest('http://127.0.0.1:3001/api/directory/businesses/lotus-dental/basics', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-locale': locale },
    body: JSON.stringify(body),
  });
}

const params = { params: Promise.resolve({ slug: 'lotus-dental' }) };
const validBody = {
  phone: '(480) 555-0100',
  website: 'lotusdental.com',
  address: '180 S Arizona Ave, Suite 102, Chandler, AZ 85225',
  hoursText: 'Monday - Friday: 9:00 - 17:00',
  shortDescription: { en: 'Family dentist in Chandler', zh: '錢德勒家庭牙醫' },
  description: { en: 'We speak Mandarin.', zh: '' },
};

afterEach(() => {
  vi.doUnmock('@/lib/api-auth');
  vi.doUnmock('@/lib/rate-limit');
  vi.doUnmock('@/lib/supabase');
  vi.doUnmock('@/lib/directory-cache');
});

describe('PATCH /api/directory/businesses/[slug]/basics', () => {
  it('saves the owner’s details and records what changed in the change log', async () => {
    const { PATCH, db } = await loadRoute({});
    const response = await PATCH(patch(validBody), params);

    expect(response.status).toBe(200);
    expect((await response.json()).message).toBe('Saved. Your public page now shows these details.');
    expect(db.updates).toHaveLength(1);
    expect(db.updates[0]).toMatchObject({
      table: 'businesses',
      id: 'b-1',
      values: {
        phone: '(480) 555-0100',
        website: 'https://lotusdental.com/',
        address: '180 S Arizona Ave, Suite 102, Chandler, AZ 85225',
        hours_json: [{ label: 'Monday - Friday', value: '9:00 - 17:00' }],
        short_description_en: 'Family dentist in Chandler',
        short_description_zh_tw: '錢德勒家庭牙醫',
        description_en: 'We speak Mandarin.',
        // An empty field is stored as empty, so the page falls back to the English text.
        description_zh_tw: null,
        // The address changed, so the old map point is cleared.
        lat: null,
        lng: null,
      },
    });
    expect(db.inserts).toEqual([
      {
        table: 'business_edit_log',
        values: {
          business_id: 'b-1',
          business_slug: 'lotus-dental',
          profile_id: 'p-1',
          actor_role: 'business_owner',
          changes: {
            phone: { from: '(480) 555-0199', to: '(480) 555-0100' },
            address: { from: '100 W Main St, Mesa, AZ 85201', to: '180 S Arizona Ave, Suite 102, Chandler, AZ 85225' },
          },
        },
      },
    ]);
  });

  it('keeps the map point when the address is unchanged, and logs nothing when nothing changed', async () => {
    const { PATCH, db } = await loadRoute({});
    const same = { ...validBody, phone: storedListing.phone, address: storedListing.address };
    expect((await PATCH(patch(same), params)).status).toBe(200);

    expect(db.updates[0].values).not.toHaveProperty('lat');
    expect(db.inserts).toHaveLength(0);
  });

  it('still saves when the change log cannot be written', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { PATCH, db } = await loadRoute({ db: fakeDb(storedListing, { logError: { message: 'relation does not exist' } }) });

    expect((await PATCH(patch(validBody), params)).status).toBe(200);
    expect(db.updates).toHaveLength(1);
  });

  it('refuses someone who does not own the listing, and lets an admin edit', async () => {
    const stranger = await loadRoute({ profile: { id: 'p-2', role: 'business_owner' } });
    const refused = await stranger.PATCH(patch(validBody, 'zh'), params);
    expect(refused.status).toBe(400);
    expect((await refused.json()).message).toBe('你無法編輯這個商家。');
    expect(stranger.db.updates).toHaveLength(0);

    const admin = await loadRoute({ profile: { id: 'p-9', role: 'admin' } });
    expect((await admin.PATCH(patch(validBody), params)).status).toBe(200);
  });

  it('rejects a body that leaves out a field and saves nothing (#586)', async () => {
    const { PATCH, db } = await loadRoute({});
    const { hoursText: _hours, ...partial } = validBody;
    void _hours;
    const response = await PATCH(patch(partial), params);

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(
      'Some listing details were missing, so nothing was saved. Reload the page and try again.'
    );
    expect(db.updates).toHaveLength(0);
    expect(db.inserts).toHaveLength(0);

    const noChinese = await PATCH(patch({ ...validBody, description: { en: 'We speak Mandarin.' } }), params);
    expect(noChinese.status).toBe(400);
    expect(db.updates).toHaveLength(0);
  });

  it('saves a description with a closing script tag as plain text (#586)', async () => {
    const { PATCH, db } = await loadRoute({});
    const response = await PATCH(
      patch({ ...validBody, description: { en: 'Great care.</script><script>alert(1)</script>', zh: '' } }),
      params
    );

    expect(response.status).toBe(200);
    expect(db.updates[0].values.description_en).toBe('Great care.alert(1)');
  });

  it('explains bad input without saving, and needs a signed-in user', async () => {
    const { PATCH, db } = await loadRoute({});
    const bad = await PATCH(patch({ ...validBody, hoursText: 'Monday 9-5' }), params);
    expect(bad.status).toBe(422);
    expect((await bad.json()).message).toContain('Day: hours');
    expect(db.updates).toHaveLength(0);

    const signedOut = await loadRoute({ profile: null });
    expect((await signedOut.PATCH(patch(validBody), params)).status).toBe(401);
  });
});

describe('BusinessBasicsEditor', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('prefills the stored details, in English and Chinese', async () => {
    const { BusinessBasicsEditor } = await import('@/components/directory/BusinessBasicsEditor');
    const basics = {
      phone: '(480) 555-0100',
      website: 'https://lotusdental.com/',
      address: '180 S Arizona Ave, Chandler, AZ 85225',
      hours: [{ label: 'Sunday', value: 'Closed' }],
      shortDescription: { en: 'Family dentist', zh: '' },
      description: { en: 'We speak Mandarin.', zh: '我們說國語。' },
    };

    const en = renderToStaticMarkup(<BusinessBasicsEditor businessSlug="lotus-dental" initialBasics={basics} locale="en" />);
    expect(en).toContain('value="(480) 555-0100"');
    expect(en).toContain('Sunday: Closed');
    expect(en).toContain('我們說國語。');
    expect(en).toContain('Save listing details');
    expect(en).toContain('value="180 S Arizona Ave, Chandler, AZ 85225"');
    expect(en).toContain('To change the business name or city');

    const zh = renderToStaticMarkup(<BusinessBasicsEditor businessSlug="lotus-dental" initialBasics={basics} locale="zh" />);
    expect(zh).toContain('營業時間');
    expect(zh).toContain('儲存商家資料');
    expect(zh).toContain('如需更改商家名稱或城市');
  });
});
