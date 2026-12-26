import type Stripe from 'stripe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getAdvertisePlans } from '@/lib/advertise';
import {
  LISTING_PLAN_FOUNDING_LIMIT,
  addListingPlanTerm,
  findListingPlanOffer,
  formatListingPlanUsd,
  listingPlanOffers,
  listingPlanReturnMessage,
  qualifiesForFoundingPrice,
} from '@/lib/listing-plan-offers';
import { compareFeaturedSignals } from '@/lib/directory-ranking';
import { splitSponsoredListings } from '@/lib/metro-categories';
import type { Business } from '@/lib/types';

type Call = { table: string; ops: Array<[string, ...unknown[]]> };
type Result = { data: unknown; error: unknown };
type Resolver = (call: Call, terminal: 'maybeSingle' | 'many') => Result;

function createFakeClient(resolve: Resolver) {
  const calls: Call[] = [];

  function from(table: string) {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const builder: Record<string, unknown> = {};
    for (const op of ['select', 'eq', 'neq', 'gt', 'order', 'limit', 'in', 'insert', 'update']) {
      builder[op] = (...args: unknown[]) => {
        call.ops.push([op, ...args]);
        return builder;
      };
    }
    builder.maybeSingle = () => Promise.resolve(resolve(call, 'maybeSingle'));
    builder.then = (onFulfilled: (value: Result) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(resolve(call, 'many')).then(onFulfilled, onRejected);
    return builder;
  }

  function rpc(table: string, { p_event }: { p_event: Record<string, unknown> }) {
    const call: Call = { table, ops: [['rpc', p_event]] };
    calls.push(call);
    return Promise.resolve(resolve(call, 'many'));
  }

  return { client: { from, rpc }, calls };
}

function hasOp(call: Call, op: string, ...args: unknown[]) {
  return call.ops.some(
    ([name, ...rest]) => name === op && args.every((arg, index) => rest[index] === arg)
  );
}

function opArgs(call: Call, op: string) {
  return call.ops.find(([name]) => name === op)?.slice(1) ?? [];
}

const now = new Date('2026-11-26T12:00:00.000Z');

function planRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'plan-1',
    business_id: 'b-1',
    owner_profile_id: 'profile-1',
    plan_id: 'sponsored-category',
    billing_interval: 'month',
    amount_cents: 5900,
    founding: false,
    status: 'active',
    scope_category: 'restaurants',
    starts_at: '2026-11-20T00:00:00.000Z',
    ends_at: '2026-12-20T00:00:00.000Z',
    stripe_checkout_session_id: 'cs_test_1',
    stripe_payment_intent_id: 'pi_1',
    created_at: '2026-11-20T00:00:00.000Z',
    updated_at: '2026-11-20T00:00:00.000Z',
    ...overrides,
  } as const;
}

function business(overrides: Partial<Business> = {}): Business {
  return {
    id: 'b-1',
    slug: 'lotus-kitchen',
    name: { en: 'Lotus Kitchen', zh: '蓮花廚房' },
    categorySlug: 'restaurants',
    city: 'Chandler',
    region: 'AZ',
    gallery: [],
    shortDescription: { en: '' },
    description: { en: '' },
    services: [],
    languages: [],
    searchAliases: [],
    verified: false,
    bilingual: false,
    newcomerFriendly: false,
    sponsored: false,
    featured: false,
    rating: 0,
    reviewCount: 0,
    lastUpdated: '2026-11-01',
    hours: [],
    ...overrides,
  };
}

const ownedBusinessRow = {
  id: 'b-1',
  slug: 'lotus-kitchen',
  owner_profile_id: 'profile-1',
  name_en: 'Lotus Kitchen',
  city: 'Chandler',
  status: 'live',
  verification_state: 'claimed',
  category: { slug: 'restaurants', name_en: 'Dining' },
};

type Fixture = {
  business?: Record<string, unknown> | null;
  ownRows?: unknown[];
  foundingRows?: unknown[];
  unexpiredRows?: unknown[];
  checkoutState?: string;
  checkoutError?: unknown;
  receipts?: unknown[];
  receiptError?: unknown;
};

function planResolver(fixture: Fixture): Resolver {
  return (call) => {
    if (call.table === 'apply_directory_checkout') {
      const event = opArgs(call, 'rpc')[0] as { action: string };
      const defaults: Record<string, string> = { prepare: 'created', bind: 'created', paid: 'saved', mock: 'saved' };
      return {
        data: event.action === 'ready' ? 'ready_v2' : fixture.checkoutState ?? defaults[event.action] ?? event.action,
        error: event.action === 'ready' ? null : fixture.checkoutError ?? null,
      };
    }
    if (call.table === 'directory_checkout_receipts') {
      if (hasOp(call, 'in')) return { data: fixture.receipts ?? [], error: fixture.receiptError ?? null };
      return { data: { session_id: 'cs_test_paid123', owner_profile_id: 'profile-1' }, error: null };
    }
    if (call.table === 'businesses') {
      return { data: fixture.business === undefined ? ownedBusinessRow : fixture.business, error: null };
    }
    if (call.table !== 'directory_listing_plans') {
      return { data: null, error: { message: `unexpected ${call.table}` } };
    }
    if (hasOp(call, 'limit', 1) && hasOp(call, 'select', 'id')) {
      return { data: [], error: null };
    }
    if (hasOp(call, 'eq', 'founding', true)) {
      return { data: (fixture.foundingRows as object[] ?? []).map((row) => ({ stripe_checkout_session_id: 'cs_test_1', ...row })), error: null };
    }
    if (hasOp(call, 'in')) {
      return { data: fixture.ownRows ?? [], error: null };
    }
    if (hasOp(call, 'gt')) {
      return { data: fixture.unexpiredRows ?? [], error: null };
    }
    return { data: [], error: null };
  };
}

async function loadPlans(
  resolve: Resolver,
  {
    mode = 'stripe',
    sessionUrl = 'https://checkout.stripe.test/cs_new',
    retrievedSession,
  }: { mode?: string; sessionUrl?: string | null; retrievedSession?: Partial<Stripe.Checkout.Session> } = {}
) {
  // A fresh module per load, so one test can load several setups.
  vi.resetModules();
  const fake = createFakeClient(resolve);
  vi.stubEnv('STRIPE_SECRET_KEY', mode === 'mock' ? '' : 'sk_test_local');
  vi.stubEnv('DIRECTORY_ADS_DEV_MODE', mode === 'mock' ? '1' : '');
  vi.stubEnv('DIRECTORY_CHECKOUT_MODE', 'test');
  const createSession = vi.fn().mockImplementation(async (params) => ({
    id: 'cs_test_new', livemode: false, metadata: params.metadata, status: 'open', url: sessionUrl, mode: 'payment', currency: 'usd',
    amount_total: params.line_items[0].price_data.unit_amount, expires_at: params.expires_at,
  }));
  const retrieveSession = vi.fn().mockResolvedValue(retrievedSession ?? {});
  const expireSession = vi.fn().mockResolvedValue({ status: 'expired' });
  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: () => fake.client,
    isSupabaseServiceConfigured: () => true,
  }));
  vi.doMock('@/lib/directory-ads', () => ({
    getDirectoryAdsRuntimeMode: () => mode,
  }));
  vi.doMock('@/lib/stripe', () => ({
    getStripeClient: () => ({ checkout: { sessions: { create: createSession, retrieve: retrieveSession, expire: expireSession } } }),
    isStripeConfigured: () => true,
  }));
  const plans = await import('@/lib/listing-plans');
  plans.resetListingPlanSchemaCache();
  return { plans, createSession, retrieveSession, expireSession, ...fake };
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('listing plan offers', () => {
  it('match the prices published on the Advertise page', () => {
    const plans = getAdvertisePlans();
    for (const offer of listingPlanOffers) {
      const plan = plans.find((item) => item.id === offer.planId);
      expect(plan?.prices).toContainEqual({ amountUsd: offer.priceCents / 100, interval: offer.interval });
      // The founding price is the one the Advertise page promises.
      expect(plan?.foundingOffer?.en).toContain(formatListingPlanUsd(offer.foundingPriceCents));
    }
    expect(findListingPlanOffer('enhanced-listing', 'month')).toBeUndefined();
    expect(findListingPlanOffer('enhanced-listing', 'year')?.foundingPriceCents).toBe(9_900);
  });

  it('adds calendar months and years without rolling past short months', () => {
    expect(addListingPlanTerm(new Date('2026-01-31T15:00:00Z'), 'month').toISOString()).toBe(
      '2026-02-28T15:00:00.000Z'
    );
    expect(addListingPlanTerm(new Date('2026-12-15T00:00:00Z'), 'month').toISOString()).toBe(
      '2027-01-15T00:00:00.000Z'
    );
    expect(addListingPlanTerm(new Date('2028-02-29T00:00:00Z'), 'year').toISOString()).toBe(
      '2029-02-28T00:00:00.000Z'
    );
    expect(addListingPlanTerm(new Date('2026-11-26T12:00:00Z'), 'year').toISOString()).toBe(
      '2027-11-26T12:00:00.000Z'
    );
  });

  it('gives founding prices to the first 10 businesses and keeps them on renewal', () => {
    expect(qualifiesForFoundingPrice({ businessAlreadyFounding: false, foundingBusinessCount: 9 })).toBe(true);
    expect(
      qualifiesForFoundingPrice({
        businessAlreadyFounding: false,
        foundingBusinessCount: LISTING_PLAN_FOUNDING_LIMIT,
      })
    ).toBe(false);
    expect(qualifiesForFoundingPrice({ businessAlreadyFounding: true, foundingBusinessCount: 25 })).toBe(true);
  });
});

describe('listing plan placement', () => {
  it('labels a sponsored category plan holder as sponsored, only in its own category, and never featured', async () => {
    const { plans } = await loadPlans(planResolver({}));
    const rows = [
      planRow(),
      planRow({ id: 'plan-2', business_id: 'b-2', scope_category: 'medical' }),
      planRow({ id: 'plan-3', business_id: 'b-3', plan_id: 'enhanced-listing', billing_interval: 'year', scope_category: null }),
      planRow({ id: 'plan-4', business_id: 'b-4', starts_at: '2026-12-20T00:00:00.000Z', ends_at: '2027-01-20T00:00:00.000Z' }),
      planRow({ id: 'plan-5', business_id: 'b-5', status: 'cancelled' }),
    ];
    const result = plans.applyListingPlansToBusinesses(
      [
        business(),
        business({ id: 'b-2', slug: 'b-2' }),
        business({ id: 'b-3', slug: 'b-3' }),
        business({ id: 'b-4', slug: 'b-4' }),
        business({ id: 'b-5', slug: 'b-5' }),
      ],
      rows as never,
      now
    );

    expect(result[0]).toMatchObject({ paidPlans: ['sponsored-category'], sponsored: true, featured: false });
    expect(compareFeaturedSignals(result[0], result[1])).toBe(0);
    expect(result.map(({ id }) => id)).toEqual(['b-1', 'b-2', 'b-3', 'b-4', 'b-5']);
    expect(result[1].sponsored).toBe(false);
    expect(result[1].paidPlans).toBeUndefined();
    expect(result[2]).toMatchObject({ paidPlans: ['enhanced-listing'], sponsored: false });
    expect(result[3].paidPlans).toBeUndefined();
    expect(result[4].paidPlans).toBeUndefined();
  });

  it('suppresses transferred or held paid plans and preserves unaffected organic order', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
    const rows = [
      planRow({ business: ownedBusinessRow }),
      planRow({ business_id: 'b-2', business: { ...ownedBusinessRow, owner_profile_id: 'replacement' } }),
      planRow({ business_id: 'b-3', business: { ...ownedBusinessRow, status: 'suppressed' } }),
    ];
    const { plans } = await loadPlans(planResolver({ unexpiredRows: rows }));
    const listings = [business({ id: 'b-2' }), business(), business({ id: 'b-3' })];
    const result = await plans.attachActiveListingPlans(listings);
    expect(result.map(({ sponsored }) => sponsored)).toEqual([false, true, false]);
    expect(splitSponsoredListings(result).organic.map(({ id }) => id)).toEqual(['b-2', 'b-3']);
  });

  it('honors live and manual terms with new sales paused and isolates test and mock placements', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
    const sessions = ['cs_live_paid', null, 'cs_test_paid', 'mock_fixture', 'unknown'];
    const listings = sessions.map((_, i) => business({ id: `b-${i}` }));
    const rows = sessions.map((session, i) => planRow({
      business: ownedBusinessRow, business_id: listings[i].id, stripe_checkout_session_id: session, founding: true,
    }));
    const { plans } = await loadPlans(planResolver({ unexpiredRows: rows, foundingRows: rows }));
    const sponsors = async () => (await plans.attachActiveListingPlans(listings)).map(({ sponsored }) => sponsored);
    expect(await sponsors()).toEqual([false, false, true, false, false]);
    vi.stubEnv('DIRECTORY_CHECKOUT_MODE', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    expect(await sponsors()).toEqual([true, true, false, false, false]);
    expect((await plans.getFoundingSpotsLeft())?.['sponsored-category']).toBe(8);
    vi.stubEnv('DIRECTORY_ADS_DEV_MODE', 'true');
    expect(await sponsors()).toEqual([false, false, false, true, false]);
    vi.stubEnv('NODE_ENV', 'production');
    expect(await sponsors()).toEqual([true, true, false, false, false]);
  });

  it('seats sponsored category plan holders before other sponsored listings', () => {
    const listings = [
      business({ id: 'ad-1', sponsored: true }),
      business({ id: 'ad-2', sponsored: true }),
      business({ id: 'organic' }),
      business({ id: 'ad-3', sponsored: true }),
      business({ id: 'plan-1', sponsored: true, paidPlans: ['sponsored-category'] }),
    ];
    const { sponsored, organic } = splitSponsoredListings(listings);

    expect(sponsored.map((item) => item.id)).toEqual(['plan-1', 'ad-1', 'ad-2']);
    expect(organic.map((item) => item.id)).toEqual(['organic', 'ad-3']);
  });

  it('builds dashboard states with founding prices, active terms and sold-out categories', async () => {
    const { plans } = await loadPlans(planResolver({}));
    const holders = ['x-1', 'x-2', 'x-3'].map((id, index) =>
      planRow({ id: `h-${index}`, business_id: id })
    );
    const foundingRows = Array.from({ length: 10 }, (_, index) => ({
      business_id: `f-${index}`,
      plan_id: 'enhanced-listing' as const,
      founding: true,
    }));

    const [enhanced, sponsored] = plans.buildListingPlanOwnerStates({
      business: business(),
      businessRows: [],
      foundingRows,
      unexpiredRows: holders as never,
      now,
    });
    expect(enhanced).toEqual({ planId: 'enhanced-listing', activeUntil: undefined, foundingPrice: false, soldOut: false });
    expect(sponsored).toEqual({ planId: 'sponsored-category', activeUntil: undefined, foundingPrice: true, soldOut: true });

    const ownRows = [
      planRow({ founding: true }),
      planRow({ id: 'plan-next', starts_at: '2026-12-20T00:00:00.000Z', ends_at: '2027-01-20T00:00:00.000Z' }),
    ];
    const [, holder] = plans.buildListingPlanOwnerStates({
      business: business(),
      businessRows: ownRows as never,
      foundingRows: [],
      unexpiredRows: [...holders, ...ownRows] as never,
      now,
    });
    expect(holder).toEqual({
      planId: 'sponsored-category',
      activeUntil: '2027-01-20T00:00:00.000Z',
      foundingPrice: true,
      soldOut: false,
    });
  });
});

// Calendar extensions, concurrent intent uniqueness, late failure rollback
// and refunds exercise the real transactional writer in tests/sql/directory-checkout.sql.
describe('handleListingPlanStripeEvent', () => {
  function event(type: string, session: Partial<Stripe.Checkout.Session>) {
    return { type, data: { object: {
      mode: 'payment', status: 'complete', currency: 'usd', livemode: false,
      amount_total: 19900, payment_intent: 'pi_ach', ...session,
    } } } as unknown as Stripe.Event;
  }

  const metadata = {
    checkout_kind: 'listing_plan',
    checkout_ref: 'fixture-reference',
    business_slug: 'lotus-kitchen',
    plan_id: 'enhanced-listing',
    plan_interval: 'year',
    business_id: 'b-1',
    owner_profile_id: 'profile-1',
    founding: 'false',
    price_cents: '19900',
    scope_category: '',
  };

  it('turns the plan on from a paid checkout, using the amount Stripe charged', async () => {
    const { plans, calls } = await loadPlans(planResolver({ business: { id: 'b-1' } }));

    await plans.handleListingPlanStripeEvent(
      event('checkout.session.completed', {
        id: 'cs_test_paid',
        amount_total: 19_900,
        metadata,
        payment_intent: 'pi_paid',
        payment_status: 'paid',
      })
    );

    expect(opArgs(calls[0], 'rpc')[0]).toMatchObject({
      action: 'paid',
      amount_cents: 19_900,
      plan_id: 'enhanced-listing',
      billing_interval: 'year',
      session_id: 'cs_test_paid',
    });
  });

  it('only records pending for delayed payments and ignores other kinds or unregistered metadata', async () => {
    const { plans, calls } = await loadPlans(planResolver({ business: { id: 'b-1' } }));

    await plans.handleListingPlanStripeEvent(
      event('checkout.session.completed', { id: 'cs_ad', metadata: { checkout_kind: 'directory_ad' }, payment_status: 'paid' })
    );
    await plans.handleListingPlanStripeEvent(
      event('checkout.session.completed', { id: 'cs_test_ach', metadata, payment_status: 'unpaid' })
    );
    await plans.handleListingPlanStripeEvent(
      event('checkout.session.completed', {
        id: 'cs_bad',
        metadata: { ...metadata, checkout_ref: '', plan_id: 'homepage-spotlight' },
        payment_status: 'paid',
      })
    );
    await plans.handleListingPlanStripeEvent(event('charge.refunded', { id: 'ch_1' }));

    expect(calls).toHaveLength(1);
    expect(opArgs(calls[0], 'rpc')[0]).toMatchObject({ action: 'pending' });
  });

  it('rejects an amount or currency mismatch and surfaces failed writes for retry', async () => {
    const { plans, calls } = await loadPlans(planResolver({ checkoutError: { code: '57014' } }));
    const paid = { id: 'cs_test_paid', metadata, payment_status: 'paid' as const };
    for (const invalid of [{ amount_total: 1 }, { currency: 'eur' }, { payment_intent: null }, { livemode: true }]) {
      await expect(plans.handleListingPlanStripeEvent(
        event('checkout.session.completed', { ...paid, ...invalid })
      )).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
    await expect(plans.handleListingPlanStripeEvent(
      event('checkout.session.completed', paid)
    )).rejects.toThrow('Unable to record payment.');
  });

  it('turns the plan on when a delayed payment succeeds', async () => {
    const { plans, calls } = await loadPlans(planResolver({ business: { id: 'b-1' } }));

    await plans.handleListingPlanStripeEvent(
      event('checkout.session.async_payment_succeeded', {
        id: 'cs_test_ach',
        amount_total: 19_900,
        metadata,
        payment_status: 'paid',
      })
    );

    expect(opArgs(calls[0], 'rpc')[0]).toMatchObject({ action: 'paid' });
  });
});

describe('confirmListingPlanCheckoutForProfile (#449)', () => {
  const metadata = {
    checkout_kind: 'listing_plan',
    checkout_ref: 'fixture-reference',
    business_slug: 'lotus-kitchen',
    plan_id: 'enhanced-listing',
    plan_interval: 'year',
    business_id: 'b-1',
    owner_profile_id: 'profile-1',
    founding: 'true',
    price_cents: '9900',
    scope_category: '',
  };
  const paidSession = {
    id: 'cs_test_paid123',
    mode: 'payment',
    status: 'complete',
    currency: 'usd',
    livemode: false,
    amount_total: 9_900,
    metadata,
    payment_intent: 'pi_paid',
    payment_status: 'paid',
  } as Partial<Stripe.Checkout.Session>;

  it('saves a paid plan when the owner comes back, without waiting for the webhook', async () => {
    const { plans, calls, retrieveSession } = await loadPlans(planResolver({ business: { id: 'b-1' } }), {
      retrievedSession: paidSession,
    });

    await expect(
      plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId: 'cs_test_paid123', profileId: 'profile-1' })
    ).resolves.toBe('saved');

    expect(retrieveSession).toHaveBeenCalledWith('cs_test_paid123');
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({
      action: 'paid',
      amount_cents: 9_900,
      founding: true,
      plan_id: 'enhanced-listing',
      session_id: 'cs_test_paid123',
    });
  });

  it('does nothing more when the webhook already saved it', async () => {
    const { plans, calls } = await loadPlans(
      planResolver({ business: { id: 'b-1' }, checkoutState: 'duplicate' }),
      { retrievedSession: paidSession }
    );

    await expect(
      plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId: 'cs_test_paid123', profileId: 'profile-1' })
    ).resolves.toBe('duplicate');
    expect(calls).toHaveLength(2);
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({ action: 'paid' });
  });

  it('waits for a bank payment that has not cleared', async () => {
    const { plans, calls } = await loadPlans(planResolver({ business: { id: 'b-1' } }), {
      retrievedSession: { ...paidSession, payment_status: 'unpaid' },
    });

    await expect(
      plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId: 'cs_test_paid123', profileId: 'profile-1' })
    ).resolves.toBe('pending');
    expect(calls).toHaveLength(2);
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({ action: 'pending' });
  });

  it("ignores another owner's session, ad checkouts and malformed IDs", async () => {
    const other = await loadPlans(planResolver({ business: { id: 'b-1' } }), { retrievedSession: paidSession });
    await expect(
      other.plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId: 'cs_test_paid123', profileId: 'profile-2' })
    ).resolves.toBe('ignored');
    expect(other.retrieveSession).not.toHaveBeenCalled();
    expect(other.calls.some((call) => hasOp(call, 'rpc'))).toBe(false);

    const ad = await loadPlans(planResolver({ business: { id: 'b-1' } }), {
      retrievedSession: { ...paidSession, metadata: { ...metadata, checkout_kind: 'directory_ad' } },
    });
    await expect(
      ad.plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId: 'cs_test_paid123', profileId: 'profile-1' })
    ).resolves.toBe('ignored');
    expect(ad.calls.some((call) => hasOp(call, 'rpc'))).toBe(false);

    const malformed = await loadPlans(planResolver({}), { retrievedSession: paidSession });
    for (const checkoutSessionId of ['{CHECKOUT_SESSION_ID}', 'pi_123', 'cs_test_../../x', 'cs_live_anothermode', '']) {
      await expect(
        malformed.plans.confirmListingPlanCheckoutForProfile({ checkoutSessionId, profileId: 'profile-1' })
      ).resolves.toBe('ignored');
    }
    expect(malformed.retrieveSession).not.toHaveBeenCalled();
  });
});

describe('owner payment status', () => {
  it('filters receipts by the signed-in owner, redacts private data and retains unresolved payments', async () => {
    const record = {
      business_id: 'b-1', plan_id: 'sponsored-category', mode: 'live', amount_cents: 5900,
      refunded_cents: 0, session_id: 'private-session', payment_intent_id: 'private-intent',
    };
    const { plans, calls } = await loadPlans(planResolver({
      ownRows: [planRow({ owner_profile_id: 'other', ends_at: '2099-01-01T00:00:00Z' })],
      receipts: [{ ...record, state: 'paid' }, { ...record, state: 'pending' }],
    }));
    vi.stubEnv('DIRECTORY_CHECKOUT_MODE', '');
    const states = await plans.getListingPlanStatesForOwnerBusinesses([business()], 'profile-1');
    const receiptQuery = calls.find((call) => call.table === 'directory_checkout_receipts')!;
    expect(hasOp(receiptQuery, 'eq', 'owner_profile_id', 'profile-1')).toBe(true);
    expect(hasOp(receiptQuery, 'eq', 'mode', 'live')).toBe(true);
    const sponsor = states.get('b-1')!.find((state) => state.planId === 'sponsored-category');
    expect(sponsor?.activeUntil).toBeUndefined();
    expect(sponsor?.payment).toEqual({ state: 'pending', amountCents: 5900, refundedCents: 0, test: false });
    expect(JSON.stringify(sponsor)).not.toContain('private');
  });

  it('preserves an open checkout after leaving the payment page and hides private identifiers', async () => {
    const receipt = {
      business_id: 'b-1', plan_id: 'sponsored-category', mode: 'test', amount_cents: 2950,
      refunded_cents: 0, session_id: 'private-session',
    };
    const { plans } = await loadPlans(planResolver({
      receipts: [{ ...receipt, state: 'paid' }, { ...receipt, state: 'created' }],
    }));
    const states = await plans.getListingPlanStatesForOwnerBusinesses([business()], 'profile-1');
    const sponsor = states.get('b-1')!.find((state) => state.planId === 'sponsored-category');
    expect(sponsor?.payment).toEqual({ state: 'created', amountCents: 2950, refundedCents: 0, test: true });
    expect(JSON.stringify(sponsor)).not.toContain('private');
  });

  it('keeps available plan data but flags an unavailable payment history', async () => {
    const { plans } = await loadPlans(planResolver({ receiptError: { message: 'Unavailable' } }));
    const states = await plans.getListingPlanStatesForOwnerBusinesses([business()], 'profile-1');
    expect(states.get('b-1')?.every((state) => state.paymentsUnavailable)).toBe(true);
    expect(await plans.getListingPlanStatesForOwnerBusinesses([business()])).toEqual(new Map());
  });
});

describe('listingPlanReturnMessage', () => {
  it('only confirms a purchase from a verified payment in English and Chinese', () => {
    for (const outcome of ['saved', 'duplicate'] as const) {
      expect(listingPlanReturnMessage('success', outcome, 'en').message).toContain('Payment confirmed.');
      expect(listingPlanReturnMessage('success', outcome, 'zh').message).toContain('已確認付款');
      expect(listingPlanReturnMessage('success', outcome, 'en').message).toContain('Next, add your photos');
      expect(listingPlanReturnMessage('success', outcome, 'zh').message).toContain('接下來，可以在這一頁');
    }
    for (const outcome of ['ignored', 'failed', 'refunded', 'review', 'cancelled', undefined] as const) {
      expect(listingPlanReturnMessage('success', outcome, 'en').tone).toBe('error');
      expect(listingPlanReturnMessage('success', outcome, 'zh').tone).toBe('error');
    }
    expect(listingPlanReturnMessage('success', 'pending', 'en').tone).toBe('pending');
    expect(listingPlanReturnMessage('success', 'pending', 'en').message).toContain('still processing');
    expect(listingPlanReturnMessage('success', 'pending', 'zh').message).toContain('請勿重複付款');
    expect(listingPlanReturnMessage('success', undefined, 'en').message).toContain('could not confirm');
    expect(listingPlanReturnMessage('cancelled', undefined, 'zh').message).toContain('已離開結帳');
    expect(listingPlanReturnMessage('success', 'refunded', 'en').message).toContain('refunded');
    expect(listingPlanReturnMessage('success', 'review', 'zh').message).toContain('重新審核');
  });
});

describe('getFoundingSpotsLeft', () => {
  it('counts founding spots left the same way checkout sets the founding price', async () => {
    const foundingRows = [
      { business_id: 'b-1', plan_id: 'enhanced-listing', founding: true },
      // A renewal by the same business still counts once.
      { business_id: 'b-1', plan_id: 'enhanced-listing', founding: true },
      { business_id: 'b-2', plan_id: 'enhanced-listing', founding: true },
      ...Array.from({ length: 10 }, (_, index) => ({
        business_id: `s-${index}`,
        plan_id: 'sponsored-category',
        founding: true,
      })),
    ];
    const { plans } = await loadPlans(planResolver({ foundingRows }));

    await expect(plans.getFoundingSpotsLeft()).resolves.toEqual({
      'enhanced-listing': 8,
      'sponsored-category': 0,
    });
  });
});

describe('createListingPlanCheckoutForProfile', () => {
  const input = {
    baseUrl: 'https://chinesearizona.com',
    businessSlug: 'lotus-kitchen',
    interval: 'year',
    locale: 'en' as const,
    planId: 'sponsored-category',
    profileId: 'profile-1',
    userEmail: 'owner@example.com',
  };

  it('creates a fixed-price Stripe checkout with the founding price while spots remain', async () => {
    const { plans, createSession, calls } = await loadPlans(planResolver({}));

    const result = await plans.createListingPlanCheckoutForProfile(input);

    expect(result).toEqual({
      message: 'Plan checkout created.',
      mode: 'redirect',
      url: 'https://checkout.stripe.test/cs_new',
    });
    const params = createSession.mock.calls[0][0];
    expect(params).toMatchObject({
      mode: 'payment',
      customer_email: 'owner@example.com',
      locale: 'en',
      // Raw braces: Stripe only fills in the session ID when they are not encoded (#449).
      success_url:
        'https://chinesearizona.com/dashboard?listingPlan=success&business=lotus-kitchen&session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://chinesearizona.com/dashboard?listingPlan=cancelled&business=lotus-kitchen',
      metadata: {
        checkout_kind: 'listing_plan',
        plan_id: 'sponsored-category',
        plan_interval: 'year',
        business_id: 'b-1',
        owner_profile_id: 'profile-1',
        founding: 'true',
        price_cents: '29500',
        scope_category: 'restaurants',
      },
    });
    expect(params.payment_intent_data.metadata.checkout_ref).toBe(params.metadata.checkout_ref);
    expect(createSession.mock.calls[0][1]).toEqual({ idempotencyKey: `directory-${params.metadata.checkout_ref}` });
    expect(opArgs(calls.at(-2)!, 'rpc')[0]).toMatchObject({
      action: 'prepare', checkout_ref: params.metadata.checkout_ref, amount_cents: 29_500,
    });
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({
      action: 'bind', mode: 'test', checkout_ref: params.metadata.checkout_ref, amount_cents: 29_500,
      business_id: 'b-1', owner_profile_id: 'profile-1', session_id: 'cs_test_new',
    });
    expect(params.line_items[0].price_data).toMatchObject({
      currency: 'usd',
      unit_amount: 29_500,
      product_data: { name: 'Sponsored category spot (1 year)' },
    });
    // The receipt names the category, not its slug (#469); the metadata keeps the slug.
    expect(params.line_items[0].price_data.product_data.description).toBe(
      'Lotus Kitchen · Chandler · Dining · Founding price'
    );
  });

  it('withholds checkout when the reservation fails or the owner is not eligible', async () => {
    const unavailable = await loadPlans(planResolver({ checkoutError: { code: 'P0001' } }));
    await expect(unavailable.plans.createListingPlanCheckoutForProfile(input)).rejects.toThrow('Unable to record');
    expect(unavailable.createSession).not.toHaveBeenCalled();
    const hidden = await loadPlans(planResolver({ business: { ...ownedBusinessRow, verification_state: null } }));
    await expect(hidden.plans.createListingPlanCheckoutForProfile(input)).rejects.toThrow('Only claimed');
    expect(hidden.createSession).not.toHaveBeenCalled();
  });

  it('only opens one payable session for simultaneous purchases, even for different intervals', async () => {
    const resolve = planResolver({});
    let reserved = false;
    const { plans, createSession, expireSession } = await loadPlans((call, terminal) => {
      if ((opArgs(call, 'rpc')[0] as { action?: string })?.action === 'prepare') {
        if (reserved) return { data: 'busy', error: null };
        reserved = true;
      }
      return resolve(call, terminal);
    });
    const attempts = await Promise.allSettled([
      plans.createListingPlanCheckoutForProfile(input),
      plans.createListingPlanCheckoutForProfile({ ...input, interval: 'month' }),
    ]);
    expect(attempts.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(attempts.find((result) => result.status === 'rejected')).toMatchObject({ reason: { status: 409 } });
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(expireSession).not.toHaveBeenCalled();
  });

  it('never returns an unbound URL and closes the matching session if the bind write fails', async () => {
    const resolve = planResolver({});
    const { plans, createSession, expireSession } = await loadPlans((call, terminal) => {
      if ((opArgs(call, 'rpc')[0] as { action?: string })?.action === 'bind') {
        return { data: null, error: { code: 'offline' } };
      }
      return resolve(call, terminal);
    });
    await expect(plans.createListingPlanCheckoutForProfile(input)).rejects.toThrow('Unable to record');
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(expireSession).toHaveBeenCalledWith('cs_test_new');
  });

  it('keeps an uncertain create on hold without clearing it on a transport error', async () => {
    const { plans, createSession, expireSession, calls } = await loadPlans(planResolver({}));
    createSession.mockRejectedValueOnce(new Error('timeout'));
    await expect(plans.createListingPlanCheckoutForProfile(input)).rejects.toThrow('timeout');
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(expireSession).not.toHaveBeenCalled();
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({ action: 'prepare' });
  });

  it('keeps checkout closed when the installed receipt transaction has the old readiness response', async () => {
    const resolve = planResolver({});
    const { plans, createSession } = await loadPlans((call, terminal) =>
      call.table === 'apply_directory_checkout' ? { data: 'ready', error: null } : resolve(call, terminal));
    await expect(plans.createListingPlanCheckoutForProfile(input)).rejects.toMatchObject({ status: 503 });
    expect(createSession).not.toHaveBeenCalled();
  });

  it('charges the full price once 10 businesses have the founding offer', async () => {
    const foundingRows = Array.from({ length: 10 }, (_, index) => ({
      business_id: `f-${index}`,
      plan_id: 'enhanced-listing',
      founding: true,
    }));
    const { plans, createSession } = await loadPlans(planResolver({ foundingRows }));

    await plans.createListingPlanCheckoutForProfile({ ...input, planId: 'enhanced-listing' });

    const params = createSession.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(19_900);
    expect(params.metadata).toMatchObject({ founding: 'false', scope_category: '' });
  });

  it('refuses a sponsored spot when the category already has 3 sponsors', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
    const holders = ['x-1', 'x-2', 'x-3'].map((id, index) => planRow({ id: `h-${index}`, business_id: id }));
    const { plans, createSession } = await loadPlans(planResolver({ unexpiredRows: holders }));

    await expect(plans.createListingPlanCheckoutForProfile(input)).rejects.toMatchObject({ status: 409 });
    expect(createSession).not.toHaveBeenCalled();
  });

  it('releases category capacity at the exact end of a reservation', async () => {
    const holders = ['x-1', 'x-2', 'x-3'].map((id, index) => planRow({ id: `h-${index}`, business_id: id }));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(holders[0].ends_at));
    const { plans, createSession } = await loadPlans(planResolver({ unexpiredRows: holders }));

    await expect(plans.createListingPlanCheckoutForProfile(input)).resolves.toMatchObject({ mode: 'redirect' });
    expect(createSession).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown plans, other owners, unclaimed listings and unconfigured sites', async () => {
    const { plans } = await loadPlans(planResolver({}));
    await expect(
      plans.createListingPlanCheckoutForProfile({ ...input, planId: 'homepage-spotlight' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      plans.createListingPlanCheckoutForProfile({ ...input, planId: 'enhanced-listing', interval: 'month' })
    ).rejects.toMatchObject({ status: 400 });

    vi.resetModules();
    const notOwner = await loadPlans(planResolver({ business: { ...ownedBusinessRow, owner_profile_id: 'someone-else' } }));
    await expect(notOwner.plans.createListingPlanCheckoutForProfile(input)).rejects.toMatchObject({ status: 403 });

    vi.resetModules();
    const unclaimed = await loadPlans(planResolver({ business: { ...ownedBusinessRow, verification_state: 'unverified' } }));
    await expect(unclaimed.plans.createListingPlanCheckoutForProfile(input)).rejects.toMatchObject({ status: 400 });

    vi.resetModules();
    const readOnly = await loadPlans(planResolver({}), { mode: 'read_only' });
    await expect(readOnly.plans.createListingPlanCheckoutForProfile(input)).rejects.toMatchObject({ status: 503 });
  });

  it('opens a Traditional Chinese checkout page for the Chinese dashboard', async () => {
    const { plans, createSession } = await loadPlans(planResolver({}));

    await plans.createListingPlanCheckoutForProfile({ ...input, locale: 'zh' });

    expect(createSession.mock.calls[0][0]).toMatchObject({
      locale: 'zh-TW',
      success_url:
        'https://chinesearizona.com/zh/dashboard?listingPlan=success&business=lotus-kitchen&session_id={CHECKOUT_SESSION_ID}',
    });
  });

  it('turns the plan on directly in local test mode without calling Stripe', async () => {
    const { plans, createSession, calls } = await loadPlans(planResolver({}), { mode: 'mock' });

    const result = await plans.createListingPlanCheckoutForProfile({ ...input, locale: 'zh' });

    expect(createSession).not.toHaveBeenCalled();
    expect(result.url).toBe('https://chinesearizona.com/zh/dashboard?listingPlan=mock&business=lotus-kitchen');
    expect(opArgs(calls.at(-1)!, 'rpc')[0]).toMatchObject({ action: 'mock', mode: 'mock' });
  });
});
