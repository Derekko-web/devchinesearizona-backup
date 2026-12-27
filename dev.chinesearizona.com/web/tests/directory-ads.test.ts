import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildDirectoryAdEventDedupeKey,
  buildDirectoryAdMetrics,
  DIRECTORY_AD_MAX_BUDGET_CENTS,
  DIRECTORY_AD_MIN_BUDGET_CENTS,
  getDirectoryAdsRuntimeMode,
  isDirectoryAdEligiblePath,
  resolveDirectoryAdCampaignStatus,
  validateDirectoryAdBudgetCents,
} from '@/lib/directory-ads';
import type { Business } from '@/lib/types';

const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;
const originalDirectoryAdsDevMode = env.DIRECTORY_ADS_DEV_MODE;
const originalStripeSecretKey = env.STRIPE_SECRET_KEY;
const originalStripeWebhookSecret = env.STRIPE_WEBHOOK_SECRET;
const originalSupabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const originalServiceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();

  if (originalNodeEnv === undefined) {
    delete env.NODE_ENV;
  } else {
    env.NODE_ENV = originalNodeEnv;
  }

  if (originalDirectoryAdsDevMode === undefined) {
    delete env.DIRECTORY_ADS_DEV_MODE;
  } else {
    env.DIRECTORY_ADS_DEV_MODE = originalDirectoryAdsDevMode;
  }

  if (originalStripeSecretKey === undefined) {
    delete env.STRIPE_SECRET_KEY;
  } else {
    env.STRIPE_SECRET_KEY = originalStripeSecretKey;
  }

  if (originalStripeWebhookSecret === undefined) {
    delete env.STRIPE_WEBHOOK_SECRET;
  } else {
    env.STRIPE_WEBHOOK_SECRET = originalStripeWebhookSecret;
  }

  if (originalSupabaseUrl === undefined) {
    delete env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  }

  if (originalServiceRoleKey === undefined) {
    delete env.SUPABASE_SERVICE_ROLE_KEY;
  } else {
    env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRoleKey;
  }
});

beforeEach(() => {
  vi.stubEnv('DIRECTORY_CHECKOUT_MODE', 'test');
  vi.stubEnv('DIRECTORY_CLICK_ADS', 'enabled');
  vi.resetModules();
  vi.clearAllMocks();
});

async function loadDirectoryAdsModuleWithSchemaReady(schemaReady: boolean) {
  const stripeCheckoutCreate = vi.fn();

  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: vi.fn(() => ({
      from: vi.fn((table: string) => {
        if (table !== 'directory_ad_campaigns') {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select: vi.fn(() => ({
            limit: vi.fn(async () =>
              schemaReady
                ? { data: [], error: null }
                : {
                    data: null,
                    error: {
                      code: 'PGRST205',
                      message:
                        "Could not find the table 'public.directory_ad_campaigns' in the schema cache",
                    },
                  }
            ),
          })),
        };
      }),
    })),
    isSupabaseServiceConfigured: vi.fn(() => true),
  }));

  vi.doMock('@/lib/stripe', () => ({
    getStripeClient: vi.fn(() => ({
      checkout: {
        sessions: {
          create: stripeCheckoutCreate,
        },
      },
      webhooks: {
        constructEvent: vi.fn(),
      },
    })),
    getStripeWebhookSecret: vi.fn(() => 'whsec_123'),
    isStripeConfigured: vi.fn(() => true),
  }));

  return {
    stripeCheckoutCreate,
    ...(await import('@/lib/directory-ads')),
  };
}

function businessFixture(overrides: Partial<Business> = {}): Business {
  return {
    id: 'business-1',
    slug: 'lotus-market',
    name: { en: 'Lotus Market', zh: '蓮花市場' },
    categorySlug: 'grocery',
    city: 'Phoenix',
    region: 'AZ',
    gallery: [],
    shortDescription: { en: 'Short description' },
    description: { en: 'Description' },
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
    lastUpdated: '2026-04-19T00:00:00.000Z',
    status: 'live',
    verificationState: 'claimed',
    hours: [],
    ...overrides,
  };
}

describe('directory ad helpers', () => {
  it('validates campaign budgets against min, max, and increment rules', () => {
    expect(validateDirectoryAdBudgetCents(DIRECTORY_AD_MIN_BUDGET_CENTS).valid).toBe(true);
    expect(validateDirectoryAdBudgetCents(DIRECTORY_AD_MIN_BUDGET_CENTS - 100).valid).toBe(false);
    expect(validateDirectoryAdBudgetCents(DIRECTORY_AD_MAX_BUDGET_CENTS + 100).valid).toBe(false);
    expect(validateDirectoryAdBudgetCents(11_000).valid).toBe(false);
    expect(validateDirectoryAdBudgetCents(10_000.1).valid).toBe(false);
  });

  it('normalizes dedupe keys by event, campaign, path, and session', () => {
    expect(
      buildDirectoryAdEventDedupeKey('click', ' campaign-1 ', '/en/directory/', ' session-1 ')
    ).toMatch(/^directory-ad:click:campaign-1:\/en\/directory:[a-f0-9]{32}$/);
  });

  it('recognizes only eligible sponsored browse paths', () => {
    expect(isDirectoryAdEligiblePath('/en/business')).toBe(true);
    expect(isDirectoryAdEligiblePath('/zh/business/phoenix/medical')).toBe(true);
    expect(isDirectoryAdEligiblePath('/en/business/test-business')).toBe(false);
    expect(isDirectoryAdEligiblePath('/en/directory')).toBe(true);
    expect(isDirectoryAdEligiblePath('/zh/directory/phoenix/medical')).toBe(true);
    expect(isDirectoryAdEligiblePath('/en/directory/business/test-business')).toBe(false);
    expect(isDirectoryAdEligiblePath('/community/news')).toBe(false);
  });

  it('resolves campaign status from timing and remaining budget', () => {
    const baseCampaign = {
      cost_per_click_cents: 300,
      ends_at: '2026-05-01T00:00:00.000Z',
      remaining_budget_cents: 900,
      status: 'active' as const,
    };

    expect(resolveDirectoryAdCampaignStatus(baseCampaign, new Date('2026-04-20T00:00:00.000Z'))).toBe(
      'active'
    );
    expect(
      resolveDirectoryAdCampaignStatus(
        { ...baseCampaign, remaining_budget_cents: 200 },
        new Date('2026-04-20T00:00:00.000Z')
      )
    ).toBe('exhausted');
    expect(
      resolveDirectoryAdCampaignStatus(
        { ...baseCampaign, status: 'paused' },
        new Date('2026-04-20T00:00:00.000Z')
      )
    ).toBe('paused');
    expect(resolveDirectoryAdCampaignStatus(baseCampaign, new Date('2026-05-02T00:00:00.000Z'))).toBe(
      'expired'
    );
    expect(
      resolveDirectoryAdCampaignStatus(
        { ...baseCampaign, status: 'pending_payment' },
        new Date('2026-04-20T00:00:00.000Z')
      )
    ).toBe('pending_payment');
  });

  it('aggregates impressions, clicks, ctr, and spend', () => {
    expect(
      buildDirectoryAdMetrics([
        { campaign_id: 'campaign-1', event_type: 'impression', cost_cents: 0 },
        { campaign_id: 'campaign-1', event_type: 'impression', cost_cents: 0 },
        { campaign_id: 'campaign-1', event_type: 'click', cost_cents: 300 },
      ])
    ).toEqual({
      impressions: 2,
      clicks: 1,
      ctr: 50,
      spendCents: 300,
    });
  });

  it('reports runtime mode for read-only, local mock, and full Stripe states', () => {
    env.NODE_ENV = 'development';
    env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    delete env.STRIPE_SECRET_KEY;
    delete env.STRIPE_WEBHOOK_SECRET;
    delete env.DIRECTORY_ADS_DEV_MODE;

    expect(getDirectoryAdsRuntimeMode()).toBe('read_only');

    env.DIRECTORY_ADS_DEV_MODE = '1';
    expect(getDirectoryAdsRuntimeMode()).toBe('mock');

    env.STRIPE_SECRET_KEY = 'sk_test_123';
    env.STRIPE_WEBHOOK_SECRET = 'whsec_123';
    expect(getDirectoryAdsRuntimeMode()).toBe('stripe');
    vi.stubEnv('DIRECTORY_CHECKOUT_MODE', 'live');
    expect(getDirectoryAdsRuntimeMode()).toBe('read_only');
    vi.stubEnv('DIRECTORY_CHECKOUT_MODE', '');
    expect(getDirectoryAdsRuntimeMode()).toBe('read_only');
    env.NODE_ENV = 'production';
    delete env.STRIPE_SECRET_KEY;
    expect(getDirectoryAdsRuntimeMode()).toBe('read_only');
  });

  it('keeps new per-click campaigns disabled when only flat-fee plans are enabled', async () => {
    env.STRIPE_SECRET_KEY = 'sk_test_local';
    vi.stubEnv('DIRECTORY_CLICK_ADS', '');
    const ads = await loadDirectoryAdsModuleWithSchemaReady(true);
    expect(ads.getDirectoryAdsRuntimeMode()).toBe('stripe');
    expect(await ads.getDirectoryAdsAvailability()).toEqual({ mode: 'read_only', unavailableReason: 'configuration' });
    expect(ads.stripeCheckoutCreate).not.toHaveBeenCalled();
  });

  it('reports read-only availability when the directory ad tables are not deployed yet', async () => {
    env.NODE_ENV = 'development';
    env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    env.STRIPE_SECRET_KEY = 'sk_test_123';
    env.STRIPE_WEBHOOK_SECRET = 'whsec_123';

    const { getDirectoryAdsAvailability } = await loadDirectoryAdsModuleWithSchemaReady(false);

    await expect(getDirectoryAdsAvailability()).resolves.toEqual({
      mode: 'read_only',
      unavailableReason: 'schema',
    });
  });

  it('blocks Stripe checkout creation until the directory ad schema is deployed', async () => {
    env.NODE_ENV = 'development';
    env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    env.STRIPE_SECRET_KEY = 'sk_test_123';
    env.STRIPE_WEBHOOK_SECRET = 'whsec_123';

    const { createDirectoryAdCheckoutForProfile, stripeCheckoutCreate } =
      await loadDirectoryAdsModuleWithSchemaReady(false);

    await expect(
      createDirectoryAdCheckoutForProfile({
        baseUrl: 'https://preview.chinesearizona.com',
        budgetCents: DIRECTORY_AD_MIN_BUDGET_CENTS,
        businessSlug: 'lotus-market',
        locale: 'en',
        profileId: 'profile-1',
        userEmail: 'owner@example.com',
      })
    ).rejects.toThrow(
      'Directory sponsorship checkout is temporarily unavailable.'
    );
    expect(stripeCheckoutCreate).not.toHaveBeenCalled();
  });

  it('does not resurrect an expired or refunded ad from old Stripe sessions when campaign state is unavailable', async () => {
    const paidSessionCreatedAt = Math.floor(Date.now() / 1000);
    const stripeCheckoutList = vi.fn(async () => ({
      data: [
        {
          id: 'cs_paid_123',
          created: paidSessionCreatedAt,
          metadata: {
            budget_cents: '200000',
            business_id: 'business-1',
            checkout_kind: 'directory_ad',
            owner_profile_id: 'owner-1',
            scope_category: 'grocery',
            scope_city: 'Phoenix',
          },
          payment_intent: 'pi_paid_123',
          payment_status: 'paid',
          status: 'complete',
        },
      ],
      has_more: false,
    }));

    vi.doMock('@/lib/supabase', () => ({
      getSupabaseServiceClient: vi.fn(() => ({
        from: vi.fn((table: string) => {
          if (table !== 'directory_ad_campaigns') {
            throw new Error(`Unexpected table: ${table}`);
          }

          return {
            select: vi.fn(() => ({
              limit: vi.fn(async () => ({
                data: null,
                error: {
                  code: 'PGRST205',
                  message:
                    "Could not find the table 'public.directory_ad_campaigns' in the schema cache",
                },
              })),
            })),
          };
        }),
      })),
      isSupabaseServiceConfigured: vi.fn(() => true),
    }));

    vi.doMock('@/lib/stripe', () => ({
      getStripeClient: vi.fn(() => ({
        checkout: {
          sessions: {
            create: vi.fn(),
            list: stripeCheckoutList,
          },
        },
        webhooks: {
          constructEvent: vi.fn(),
        },
      })),
      getStripeWebhookSecret: vi.fn(() => 'whsec_123'),
      isStripeConfigured: vi.fn(() => true),
    }));

    const { attachActiveDirectoryAdCampaigns: attachActiveCampaigns, getDirectoryAdCampaignsForOwnerBusinesses: getOwnerCampaigns } =
      await import('@/lib/directory-ads');

    const [business] = await attachActiveCampaigns([businessFixture()]);
    expect(business.sponsored).toBe(false);
    expect(business.activeDirectoryAdCampaign).toBeUndefined();
    const ownerCampaigns = await getOwnerCampaigns('owner-1', [businessFixture()]);
    expect(ownerCampaigns.size).toBe(0);
    expect(stripeCheckoutList).not.toHaveBeenCalled();
  });

  it('requires the receipt transaction before opening checkout', async () => {
    env.STRIPE_SECRET_KEY = 'sk_test_fixture';
    const ads = await loadDirectoryAdsModuleWithSchemaReady(true);
    expect(await ads.getDirectoryAdsAvailability()).toEqual({
      mode: 'read_only', unavailableReason: 'schema',
    });
    expect(ads.stripeCheckoutCreate).not.toHaveBeenCalled();
  });
});

async function loadDirectoryAdCheckout(owner: string, verification: string | null = 'claimed') {
  env.STRIPE_SECRET_KEY = 'sk_test_local';
  const rpc = vi.fn().mockImplementation(async (_fn, { p_event }) => ({
    data: p_event.action === 'ready' ? 'ready_v2' : 'created', error: null,
  }));
  const from = vi.fn(() => {
    const query = {
      select: () => query, eq: () => query, order: async () => ({ data: [], error: null }),
      limit: async () => ({ data: [], error: null }),
      maybeSingle: async () => ({ data: {
        id: 'b-1', slug: 'lotus-market', name_en: 'Lotus Market', owner_profile_id: owner, city: 'Phoenix',
        status: 'live', verification_state: verification, category: { slug: 'grocery' },
      }, error: null }),
    };
    return query;
  });
  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: () => ({ from, rpc }),
    isSupabaseServiceConfigured: () => true,
  }));
  const create = vi.fn().mockImplementation(async (params) => ({
    id: 'cs_test_ad', livemode: false, metadata: params.metadata, status: 'open', url: 'https://checkout.stripe.test/ad', mode: 'payment', currency: 'usd',
    amount_total: params.line_items[0].price_data.unit_amount, expires_at: params.expires_at,
  }));
  vi.doMock('@/lib/stripe', () => ({
    getStripeClient: () => ({ checkout: { sessions: { create } } }),
    getStripeWebhookSecret: () => 'whsec_local',
    isStripeConfigured: () => true,
  }));
  const { createDirectoryAdCheckoutForProfile } = await import('@/lib/directory-ads');
  return { createDirectoryAdCheckoutForProfile, create, rpc };
}

describe('directory ad checkout eligibility', () => {
  const input = {
    baseUrl: 'https://outside.invalid', businessSlug: 'lotus-market', budgetCents: 10000,
    profileId: 'owner', locale: 'zh' as const,
  };

  it('reserves a Chinese checkout without using an untrusted return host', async () => {
    const { createDirectoryAdCheckoutForProfile, create, rpc } = await loadDirectoryAdCheckout('owner');
    expect((await createDirectoryAdCheckoutForProfile(input)).url).toBe('https://checkout.stripe.test/ad');
    const params = create.mock.calls[0][0];
    expect(params.locale).toBe('zh-TW');
    expect(create.mock.calls[0][1]).toEqual({ idempotencyKey: `directory-${params.metadata.checkout_ref}` });
    expect(rpc.mock.calls.at(-2)?.[1].p_event).toMatchObject({ action: 'prepare', checkout_ref: params.metadata.checkout_ref });
    expect(params.cancel_url).not.toContain('outside.invalid');
    expect(params.success_url).not.toContain('outside.invalid');
    expect(params.payment_intent_data.metadata.checkout_ref).toBe(params.metadata.checkout_ref);
    expect(rpc.mock.calls.at(-1)?.[1].p_event).toMatchObject({
      kind: 'directory_ad', action: 'bind', mode: 'test', business_id: 'b-1',
      amount_cents: 10000, owner_profile_id: 'owner', session_id: 'cs_test_ad',
    });
  });

  it.each([['other', 'claimed'], ['owner', null], ['owner', 'unverified']])(
    'rejects a different owner or missing verification (%s, %s)',
    async (owner, verification) => {
      const checkout = await loadDirectoryAdCheckout(owner!, verification);
      await expect(checkout.createDirectoryAdCheckoutForProfile(input)).rejects.toThrow();
      expect(checkout.create).not.toHaveBeenCalled();
    }
  );
});

function completedDirectoryAdCheckout(
  type = 'checkout.session.completed',
  fields: Record<string, unknown> = {},
  metadata: Record<string, string> = {}
) {
  return {
    id: 'evt_checkout_completed',
    type,
    data: {
      object: {
        id: 'cs_test_new',
        mode: 'payment', amount_total: 10_000, currency: 'usd', livemode: false,
        payment_intent: 'pi_new', payment_status: 'paid', status: 'complete', ...fields,
        metadata: {
          checkout_kind: 'directory_ad', checkout_ref: 'fixture-ad',
          budget_cents: '10000', business_id: 'business-1', business_slug: 'lotus-market',
          owner_profile_id: 'owner-1', scope_city: 'Phoenix', scope_category: 'grocery',
          ...metadata,
        },
      },
    },
  } as never;
}

async function loadWebhookHandler() {
  env.STRIPE_SECRET_KEY = 'sk_test_local';
  const rpc = vi.fn().mockImplementation(async (_method, { p_event }) => ({
    data: p_event.action === 'paid' ? 'saved' : p_event.action,
    error: null,
  }));
  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: () => ({ rpc }),
    isSupabaseServiceConfigured: () => true,
  }));
  const { handleDirectoryAdStripeEvent } = await import('@/lib/directory-ads');
  return { handleDirectoryAdStripeEvent, rpc };
}

describe('directory ad Stripe webhook handling', () => {
  it('settles a paid checkout through one transaction without fetching Stripe', async () => {
    const { handleDirectoryAdStripeEvent, rpc } = await loadWebhookHandler();
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('apply_directory_checkout', {
      p_event: expect.objectContaining({
        action: 'paid', kind: 'directory_ad', amount_cents: 10_000,
        session_id: 'cs_test_new', payment_intent_id: 'pi_new', mode: 'test',
      }),
    });
  });

  it('waits for bank settlement and handles failure and expired checkouts separately', async () => {
    const { handleDirectoryAdStripeEvent, rpc } = await loadWebhookHandler();
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout('checkout.session.completed', { payment_status: 'unpaid' }));
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout('checkout.session.async_payment_succeeded', { payment_intent: { id: 'pi_new' } }));
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout('checkout.session.async_payment_failed', { payment_status: 'unpaid' }));
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout('checkout.session.expired', { status: 'expired', payment_intent: null, payment_status: 'unpaid' }));
    expect(rpc.mock.calls.map(([, args]) => args.p_event.action)).toEqual(['pending', 'paid', 'failed', 'cancelled']);
    expect(rpc.mock.calls[1][1].p_event.payment_intent_id).toBe('pi_new');
  });

  it('never releases a reservation on an inconsistent failure or expiration', async () => {
    const { handleDirectoryAdStripeEvent, rpc } = await loadWebhookHandler();
    for (const type of ['checkout.session.expired', 'checkout.session.async_payment_failed']) {
      await expect(handleDirectoryAdStripeEvent(completedDirectoryAdCheckout(type))).rejects.toThrow();
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it('fails closed on inconsistent or unregistered checkouts', async () => {
    const { handleDirectoryAdStripeEvent, rpc } = await loadWebhookHandler();
    for (const override of [
      { payment_status: 'no_payment_required' }, { amount_total: 1 }, { amount_total: null },
      { livemode: true }, { mode: 'subscription' }, { currency: 'eur' }, { payment_intent: null },
    ]) {
      await expect(handleDirectoryAdStripeEvent(completedDirectoryAdCheckout(undefined, override))).rejects.toThrow();
    }
    await handleDirectoryAdStripeEvent(completedDirectoryAdCheckout(undefined, {}, { checkout_ref: '' }));
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([false, true])('fails a transaction without attempting an alternate grant (top-up %s)', async (topUp) => {
    const { handleDirectoryAdStripeEvent, rpc } = await loadWebhookHandler();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'write failed' } });
    await expect(handleDirectoryAdStripeEvent(
      completedDirectoryAdCheckout(undefined, {}, topUp ? { campaign_id: 'campaign-1' } : {})
    )).rejects.toThrow('Unable to record payment');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1].p_event.campaign_id).toBe(topUp ? 'campaign-1' : undefined);
  });
});

// Only model the new RPC boundary here. The disposable PostgreSQL suite
// exercises the actual locks, ledger, permissions and rollback.
function fakeDirectoryAdDatabase() {
  const campaign = {
    id: 'campaign-1',
    business: { slug: 'lotus-market', owner_profile_id: 'owner-1', city: 'Phoenix',
      category: { slug: 'grocery' }, status: 'live', verification_state: 'claimed' },
    business_id: 'business-1',
    owner_profile_id: 'owner-1',
    status: 'active',
    budget_cents: 10_000,
    remaining_budget_cents: 10_000,
    cost_per_click_cents: 300,
    scope_city: 'Phoenix',
    scope_category: 'grocery',
    starts_at: new Date().toISOString(),
    ends_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
    stripe_checkout_session_id: 'cs_live_1',
    stripe_payment_intent_id: 'pi_1',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const events = new Map<string, Record<string, unknown>>();

  const client = {
    from: vi.fn((table: string) => {
      if (table !== 'directory_ad_campaigns') throw new Error(`Unexpected table: ${table}`);
      const builder = {
        select: () => builder, eq: () => builder, in: () => builder,
        maybeSingle: async () => ({ data: { ...campaign }, error: null }),
        order: async () => ({ data: [{ ...campaign }], error: null }),
        limit: async () => ({ data: [{ id: campaign.id }], error: null }),
      };
      return builder;
    }),
    rpc: vi.fn(async (name: string, { p_event: event }: { p_event: Record<string, string> }) => {
      expect(name).toBe('record_directory_ad_event');
      if (events.has(event.dedupe_key)) return { data: 'duplicate', error: null };
      events.set(event.dedupe_key, event);
      if (event.event_type === 'impression') return { data: 'recorded', error: null };
      campaign.remaining_budget_cents -= campaign.cost_per_click_cents;
      return { data: 'billed', error: null };
    }),
  };

  return { campaign, client, events };
}

async function loadDirectoryAdEventRecorder() {
  const database = fakeDirectoryAdDatabase();
  vi.stubEnv('DIRECTORY_CHECKOUT_MODE', '');
  vi.stubEnv('STRIPE_SECRET_KEY', '');

  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: vi.fn(() => database.client),
    isSupabaseServiceConfigured: vi.fn(() => true),
  }));
  vi.doMock('@/lib/stripe', () => ({
    getStripeClient: vi.fn(() => null),
    getStripeWebhookSecret: vi.fn(() => 'whsec_123'),
    isStripeConfigured: vi.fn(() => true),
  }));

  const ads = await import('@/lib/directory-ads');
  return { database, ...ads };
}

function sponsoredClick(sessionId: string, visitorAddress: string) {
  return {
    businessId: 'business-1',
    campaignId: 'campaign-1',
    eventType: 'click' as const,
    pagePath: '/en/directory',
    sessionId,
    visitorAddress,
  };
}

describe('directory ad click billing', () => {
  it('keeps public exposure and spend off when disabled without querying the campaigns', async () => {
    const { database, attachActiveDirectoryAdCampaigns, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    vi.stubEnv('DIRECTORY_CLICK_ADS', '');
    const [regular, editorial] = await attachActiveDirectoryAdCampaigns([
      businessFixture(), businessFixture({ id: 'business-2', sponsored: true }),
    ]);
    expect(regular.sponsored).toBe(false);
    expect(regular.activeDirectoryAdCampaign).toBeUndefined();
    expect(editorial.sponsored).toBe(true);
    expect(await recordDirectoryAdEvent(sponsoredClick('session', '203.0.113.8'))).toEqual({ billed: false, recorded: false });
    expect(database.client.from).not.toHaveBeenCalled();
    expect(database.client.rpc).not.toHaveBeenCalled();
  });

  it('preserves eligible live campaigns independently of checkout and never bills sandbox rows there', async () => {
    const { database, attachActiveDirectoryAdCampaigns, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    const [live] = await attachActiveDirectoryAdCampaigns([businessFixture()]);
    expect(live.sponsored).toBe(true);
    expect(live.activeDirectoryAdCampaign?.id).toBe('campaign-1');
    for (const session of ['mock_1', 'cs_test_fake', 'not-a-session']) {
      database.campaign.stripe_checkout_session_id = session;
      expect((await attachActiveDirectoryAdCampaigns([businessFixture()]))[0].sponsored).toBe(false);
      expect(await recordDirectoryAdEvent(sponsoredClick('session', '203.0.113.8'))).toEqual({ billed: false, recorded: false });
    }
    expect(database.client.rpc).not.toHaveBeenCalled();
  });

  it('does not accept charges against an ephemeral local visitor key or snapshot', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    vi.stubEnv('DIRECTORY_VISITOR_KEY', '');
    for (const source of ['local', 'snapshot']) {
      vi.stubEnv('DIRECTORY_SOURCE', source);
      expect(await recordDirectoryAdEvent(sponsoredClick('session', '203.0.113.8'))).toEqual({ billed: false, recorded: false });
    }
    expect(database.client.rpc).not.toHaveBeenCalled();
  });

  it('rejects incomplete atomic writes and never falls back to a debit or alternate ledger write', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    database.client.rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(recordDirectoryAdEvent(sponsoredClick('session', '203.0.113.8'))).rejects.toThrow();
    expect(database.client.rpc).toHaveBeenCalledTimes(1);
    expect(database.campaign.remaining_budget_cents).toBe(10_000);
    expect(database.events.size).toBe(0);
  });

  it('bills a visitor once per campaign per day, whatever session id they send', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();

    const first = await recordDirectoryAdEvent(sponsoredClick('session-a', '203.0.113.7'));
    const second = await recordDirectoryAdEvent(sponsoredClick('session-b', '203.0.113.7'));
    const third = await recordDirectoryAdEvent({
      ...sponsoredClick('session-c', '203.0.113.7'),
      pagePath: '/zh/directory',
    });

    expect(first.billed).toBe(true);
    expect(second.billed).toBe(false);
    expect(third.billed).toBe(false);
    expect(database.campaign.remaining_budget_cents).toBe(9_700);
  });

  it('bills clicks from different visitors separately', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();

    await recordDirectoryAdEvent(sponsoredClick('session-a', '203.0.113.7'));
    await recordDirectoryAdEvent(sponsoredClick('session-a', '198.51.100.4'));

    expect(database.campaign.remaining_budget_cents).toBe(9_400);
  });

  it('does not report impressions or bill a campaign whose owner changed', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    database.campaign.business.owner_profile_id = 'new-owner';
    const click = sponsoredClick('session-a', '203.0.113.7');
    expect(await recordDirectoryAdEvent(click)).toEqual({ billed: false, recorded: false });
    expect(await recordDirectoryAdEvent({ ...click, eventType: 'impression' })).toEqual({ billed: false, recorded: false });
    expect(database.events.size).toBe(0);
  });

  it('does not store a raw impression session ID or return campaign details', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();
    expect(await recordDirectoryAdEvent({
      ...sponsoredClick('session-a', '203.0.113.7'), eventType: 'impression',
    })).toEqual({ recorded: true, billed: false });
    expect([...database.events.keys()].some((key) => key.includes('session-a'))).toBe(false);
  });

  it('does not store the visitor address in the dedupe key', async () => {
    const { database, recordDirectoryAdEvent } = await loadDirectoryAdEventRecorder();

    await recordDirectoryAdEvent(sponsoredClick('session-a', '203.0.113.7'));

    expect([...database.events.keys()].some((key) => key.includes('203.0.113.7'))).toBe(false);
  });
});
