import { randomUUID } from 'node:crypto';

import type Stripe from 'stripe';

import { getDirectoryAdsRuntimeMode, type DirectoryAdsRuntimeMode } from '@/lib/directory-ads';
import {
  LISTING_PLAN_FOUNDING_LIMIT,
  SPONSORED_CATEGORY_PLAN_LIMIT,
  findListingPlanOffer,
  isListingPlanId,
  isListingPlanInterval,
  isUnresolvedPlanPayment,
  listingPlanIds,
  listingPlanNames,
  listingPlanPriceCents,
  qualifiesForFoundingPrice,
  type ListingPlanCheckoutOutcome,
  type ListingPlanId,
  type ListingPlanInterval,
  type ListingPlanOwnerState,
  type OwnerPlanPayment,
} from '@/lib/listing-plan-offers';
import { withLocale } from '@/lib/routing';
import { siteUrl } from '@/lib/seo';
import { getStripeClient, isStripeConfigured } from '@/lib/stripe';
import { getDataServiceClient, isDataServiceConfigured } from '@/lib/directory-database';
import type { Business, Locale } from '@/lib/types';
import {
  checkoutOrigin, checkoutOwnerEligible, directoryCheckoutReady, mockDirectoryCheckout,
  createReservedDirectoryCheckout, DirectoryCheckoutInProgress, directoryContractMode,
  isCurrentDirectoryContract, settleDirectoryCheckout, stripeKeyMode,
} from '@/lib/directory-checkout';

export type ListingPlanRow = {
  id: string;
  business_id: string;
  owner_profile_id: string;
  plan_id: ListingPlanId;
  billing_interval: ListingPlanInterval;
  amount_cents: number;
  founding: boolean;
  status: 'active' | 'cancelled';
  scope_category: string | null;
  starts_at: string;
  ends_at: string;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ListingPlanAvailability = {
  mode: DirectoryAdsRuntimeMode;
  unavailableReason?: 'configuration' | 'schema';
};

export type ListingPlanCheckoutResult = {
  message: string;
  mode: 'redirect';
  url: string;
};

export class ListingPlanError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ListingPlanError';
    this.status = status;
  }
}

const LISTING_PLAN_TABLE = 'directory_listing_plans';
const SCHEMA_CACHE_TTL_MS = 60_000;
const CHECKOUT_KIND = 'listing_plan';

let schemaReadyCache: { checkedAt: number; ready: boolean } | undefined;

function text(locale: Locale, en: string, zh: string) {
  return locale === 'zh' ? zh : en;
}

function requireServiceClient() {
  const client = getDataServiceClient();
  if (!client) {
    throw new ListingPlanError('Supabase service role is required for listing plans.', 503);
  }

  return client;
}

function isMissingTableError(error?: { code?: string | null; message?: string | null } | null) {
  return error?.code === 'PGRST205' || (error?.message ?? '').includes(LISTING_PLAN_TABLE);
}

export function resetListingPlanSchemaCache() {
  schemaReadyCache = undefined;
}

async function isListingPlansSchemaReady() {
  if (!isDataServiceConfigured()) {
    return false;
  }

  const now = Date.now();
  if (schemaReadyCache && now - schemaReadyCache.checkedAt < SCHEMA_CACHE_TTL_MS) {
    return schemaReadyCache.ready;
  }

  const { error } = await requireServiceClient().from(LISTING_PLAN_TABLE).select('id').limit(1);
  schemaReadyCache = { checkedAt: now, ready: !error };
  return !error;
}

export async function getListingPlanAvailability(): Promise<ListingPlanAvailability> {
  const mode = getDirectoryAdsRuntimeMode();
  if (mode === 'read_only') {
    return { mode, unavailableReason: 'configuration' };
  }

  if (!(await isListingPlansSchemaReady()) || !(await directoryCheckoutReady())) {
    return { mode: 'read_only', unavailableReason: 'schema' };
  }

  return { mode };
}

export function isListingPlanRowLive(row: Pick<ListingPlanRow, 'status' | 'starts_at' | 'ends_at'>, now: Date) {
  const time = now.getTime();
  return (
    row.status === 'active' &&
    new Date(row.starts_at).getTime() <= time &&
    new Date(row.ends_at).getTime() > time
  );
}

// Paid plans that are running right now, by business. The sponsored category
// plan only counts on the category it was bought for.
export function getLivePlanIdsForBusiness(
  business: Pick<Business, 'id' | 'categorySlug'>,
  rows: ListingPlanRow[],
  now: Date
): ListingPlanId[] {
  const live = new Set<ListingPlanId>();
  for (const row of rows) {
    if (row.business_id !== business.id || !isListingPlanRowLive(row, now)) {
      continue;
    }

    if (
      row.plan_id === 'sponsored-category' &&
      (!row.scope_category || row.scope_category !== business.categorySlug)
    ) {
      continue;
    }

    live.add(row.plan_id);
  }

  return listingPlanIds.filter((planId) => live.has(planId));
}

export function applyListingPlansToBusinesses(
  businesses: Business[],
  rows: ListingPlanRow[],
  now = new Date()
): Business[] {
  if (rows.length === 0) {
    return businesses;
  }

  return businesses.map((business) => {
    const paidPlans = getLivePlanIdsForBusiness(business, rows, now);
    if (paidPlans.length === 0) {
      return business;
    }

    return {
      ...business,
      paidPlans,
      legacySponsored: business.legacySponsored ?? business.sponsored,
      // A sponsored category plan always carries the "Sponsored / 贊助" label.
      // It never touches `featured`, which editors choose and is never sold.
      sponsored: business.sponsored || paidPlans.includes('sponsored-category'),
    };
  });
}

async function listUnexpiredPlanRows(
  now = new Date(),
  purpose: 'public' | 'owner' | 'checkout' = 'owner'
): Promise<ListingPlanRow[]> {
  const client = requireServiceClient();
  const table = client.from(LISTING_PLAN_TABLE);
  const query = purpose === 'public'
    ? table.select('*,business:businesses!inner(slug,owner_profile_id,status,verification_state)')
    : table.select('*');
  const { data, error } = await query
    .eq('status', 'active')
    .gt('ends_at', now.toISOString());

  if (error) {
    if (purpose === 'checkout') throw new ListingPlanError('Unable to check plan availability.', 503);
    if (!isMissingTableError(error)) {
      console.error('[listing-plans] Unable to load listing plans:', error.message);
    }
    return [];
  }

  if (purpose === 'public') {
    type CurrentPlan = ListingPlanRow & {
      business: { slug: string; owner_profile_id: string | null; status: string; verification_state: string };
    };
    return ((data ?? []) as unknown as CurrentPlan[]).filter((row) =>
      isCurrentDirectoryContract(row) && row.business?.owner_profile_id === row.owner_profile_id && checkoutOwnerEligible(row.business)
    );
  }
  return ((data ?? []) as ListingPlanRow[]).filter(isCurrentDirectoryContract);
}

export async function attachActiveListingPlans(businesses: Business[]): Promise<Business[]> {
  if (businesses.length === 0 || !isDataServiceConfigured()) {
    return businesses;
  }

  try {
    const now = new Date();
    return applyListingPlansToBusinesses(businesses, await listUnexpiredPlanRows(now, 'public'), now);
  } catch (error) {
    console.error('[listing-plans] Unable to attach listing plans:', error);
    return businesses;
  }
}

// Businesses (other than `exceptBusinessId`) holding a sponsored category plan
// that has not ended yet in `category`.
export function countSponsoredCategoryHolders(
  rows: ListingPlanRow[],
  category: string,
  exceptBusinessId: string,
  now: Date
) {
  const holders = new Set<string>();
  for (const row of rows) {
    if (
      row.plan_id === 'sponsored-category' &&
      row.status === 'active' &&
      new Date(row.ends_at).getTime() > now.getTime() &&
      row.scope_category === category &&
      row.business_id !== exceptBusinessId
    ) {
      holders.add(row.business_id);
    }
  }

  return holders.size;
}

export function countFoundingBusinesses(rows: Pick<ListingPlanRow, 'business_id' | 'plan_id' | 'founding'>[], planId: ListingPlanId) {
  return new Set(
    rows.filter((row) => row.plan_id === planId && row.founding).map((row) => row.business_id)
  ).size;
}

export function buildListingPlanOwnerStates(input: {
  business: Pick<Business, 'id' | 'categorySlug'>;
  businessRows: ListingPlanRow[];
  foundingRows: Pick<ListingPlanRow, 'business_id' | 'plan_id' | 'founding'>[];
  unexpiredRows: ListingPlanRow[];
  now: Date;
}): ListingPlanOwnerState[] {
  const { business, businessRows, foundingRows, unexpiredRows, now } = input;

  return listingPlanIds.map((planId) => {
    const ownRows = businessRows.filter(
      (row) => row.business_id === business.id && row.plan_id === planId
    );
    const activeUntil = ownRows
      .filter((row) => row.status === 'active' && new Date(row.ends_at).getTime() > now.getTime())
      .map((row) => row.ends_at)
      .sort()
      .at(-1);
    const foundingPrice = qualifiesForFoundingPrice({
      businessAlreadyFounding: ownRows.some((row) => row.founding),
      foundingBusinessCount: countFoundingBusinesses(foundingRows, planId),
    });
    const soldOut =
      planId === 'sponsored-category' &&
      !activeUntil &&
      countSponsoredCategoryHolders(unexpiredRows, business.categorySlug, business.id, now) >=
        SPONSORED_CATEGORY_PLAN_LIMIT;

    return { planId, activeUntil, foundingPrice, soldOut };
  });
}

async function listFoundingRows() {
  const { data, error } = await requireServiceClient()
    .from(LISTING_PLAN_TABLE)
    .select('business_id, plan_id, founding, stripe_checkout_session_id')
    .eq('founding', true);

  if (error) {
    throw new ListingPlanError('Unable to check founding offers right now.', 503);
  }

  return ((data ?? []) as Pick<ListingPlanRow,
    'business_id' | 'plan_id' | 'founding' | 'stripe_checkout_session_id'>[]).filter(isCurrentDirectoryContract);
}

async function listRowsForBusinessIds(businessIds: string[]) {
  if (businessIds.length === 0) {
    return [];
  }

  const { data, error } = await requireServiceClient()
    .from(LISTING_PLAN_TABLE)
    .select('*')
    .in('business_id', businessIds)
    .order('ends_at', { ascending: false });

  if (error) {
    throw new ListingPlanError('Unable to load listing plans right now.', 503);
  }

  return ((data ?? []) as ListingPlanRow[]).filter(isCurrentDirectoryContract);
}

async function listOwnerPayments(profileId: string, businessIds: string[]) {
  const { data, error } = await requireServiceClient().from('directory_checkout_receipts')
    .select('business_id,plan_id,state,mode,amount_cents,refunded_cents')
    .eq('kind', CHECKOUT_KIND)
    .eq('owner_profile_id', profileId)
    .in('business_id', businessIds)
    .eq('mode', directoryContractMode())
    .order('updated_at', { ascending: false });
  if (error || !data) return null;

  const payments = new Map<string, OwnerPlanPayment>();
  for (const row of data) {
    const key = `${row.business_id}/${row.plan_id}`;
    const existing = payments.get(key);
    // An unresolved order needs attention even if a later term was paid.
    if (existing && (isUnresolvedPlanPayment(existing.state) || !isUnresolvedPlanPayment(row.state))) continue;
    payments.set(key, {
      state: row.state, amountCents: row.amount_cents, refundedCents: row.refunded_cents, test: row.mode !== 'live',
    });
  }
  return payments;
}

export async function getListingPlanStatesForOwnerBusinesses(
  businesses: Business[],
  profileId?: string
): Promise<Map<string, ListingPlanOwnerState[]>> {
  const states = new Map<string, ListingPlanOwnerState[]>();
  if (!profileId || businesses.length === 0 || !(await isListingPlansSchemaReady())) {
    return states;
  }

  try {
    const now = new Date();
    const businessIds = businesses.map((business) => business.id);
    const [businessRows, foundingRows, unexpiredRows, payments] = await Promise.all([
      listRowsForBusinessIds(businessIds),
      listFoundingRows(),
      listUnexpiredPlanRows(now),
      listOwnerPayments(profileId, businessIds).catch(() => null),
    ]);
    const ownerRows = businessRows.filter((row) => row.owner_profile_id === profileId);
    for (const business of businesses) {
      const plans = buildListingPlanOwnerStates({
        business, businessRows: ownerRows, foundingRows, unexpiredRows, now,
      });
      states.set(business.id, plans.map((plan) => ({
        ...plan,
        payment: payments?.get(`${business.id}/${plan.planId}`),
        paymentsUnavailable: !payments,
      })));
    }
  } catch {
    console.error('[listing-plans] Unable to load owner plan states.');
  }

  return states;
}

type OwnedBusiness = {
  id: string;
  slug: string;
  name_en: string;
  city: string;
  categorySlug: string;
  // Shown on the Stripe receipt instead of the slug (#469).
  categoryName: string;
};

async function getOwnedLiveBusiness(profileId: string, businessSlug: string, locale: Locale): Promise<OwnedBusiness> {
  const { data, error } = await requireServiceClient()
    .from('businesses')
    .select(
      'id, slug, owner_profile_id, name_en, city, status, verification_state, category:business_categories!inner (slug, name_en)'
    )
    .eq('slug', businessSlug)
    .maybeSingle();

  if (error || !data) {
    throw new ListingPlanError(text(locale, 'Business not found.', '找不到這個商家。'), 404);
  }

  const row = data as {
    id: string;
    slug: string;
    owner_profile_id?: string | null;
    name_en: string;
    city: string;
    status: string;
    verification_state?: string | null;
    category?: { slug: string; name_en?: string | null } | Array<{ slug: string; name_en?: string | null }> | null;
  };

  if (row.owner_profile_id !== profileId) {
    throw new ListingPlanError(
      text(locale, 'You cannot buy a plan for this listing.', '你無法為這個商家購買方案。'),
      403
    );
  }

  if (!checkoutOwnerEligible(row)) {
    throw new ListingPlanError(
      text(
        locale,
        'Only claimed listings that are live can buy a plan.',
        '只有已認領且已上線的商家可以購買方案。'
      )
    );
  }

  const category = Array.isArray(row.category) ? row.category[0] : row.category;

  return {
    id: row.id,
    slug: row.slug,
    name_en: row.name_en,
    city: row.city,
    categorySlug: category?.slug ?? '',
    categoryName: category?.name_en?.trim() || category?.slug || '',
  };
}

function dashboardReturnUrl(
  locale: Locale,
  businessSlug: string,
  outcome: 'success' | 'cancelled' | 'mock',
  baseUrl = siteUrl
) {
  const url = new URL(withLocale(locale, '/dashboard'), checkoutOrigin(baseUrl));
  url.searchParams.set('listingPlan', outcome);
  url.searchParams.set('business', businessSlug);
  return url.toString();
}

// Stripe swaps in the session ID only when the braces are not URL-encoded, so
// the placeholder is appended as plain text. The dashboard uses it to save the
// plan as soon as the owner is back (#449).
function stripeSuccessUrl(locale: Locale, businessSlug: string, baseUrl = siteUrl) {
  return `${dashboardReturnUrl(locale, businessSlug, 'success', baseUrl)}&session_id={CHECKOUT_SESSION_ID}`;
}

export async function createListingPlanCheckoutForProfile(input: {
  baseUrl?: string;
  businessSlug: string;
  interval: string;
  locale: Locale;
  planId: string;
  profileId: string;
  userEmail?: string | null;
}): Promise<ListingPlanCheckoutResult> {
  const { locale } = input;
  if (!isListingPlanId(input.planId) || !isListingPlanInterval(input.interval)) {
    throw new ListingPlanError(text(locale, 'Choose a plan first.', '請先選擇方案。'));
  }

  const offer = findListingPlanOffer(input.planId, input.interval);
  if (!offer) {
    throw new ListingPlanError(text(locale, 'That plan is not offered.', '沒有這個方案。'));
  }

  const availability = await getListingPlanAvailability();
  if (availability.mode === 'read_only') {
    throw new ListingPlanError(
      text(locale, 'Online plan checkout is not set up yet.', '線上購買方案尚未開放。'),
      503
    );
  }

  const business = await getOwnedLiveBusiness(input.profileId, input.businessSlug, locale);
  const now = new Date();
  const [ownRows, foundingRows, unexpiredRows] = await Promise.all([
    listRowsForBusinessIds([business.id]),
    listFoundingRows(),
    listUnexpiredPlanRows(now, 'checkout'),
  ]);
  const [state] = buildListingPlanOwnerStates({
    business,
    businessRows: ownRows,
    foundingRows,
    unexpiredRows,
    now,
  }).filter((item) => item.planId === offer.planId);

  if (state?.soldOut) {
    throw new ListingPlanError(
      text(
        locale,
        'All 3 sponsored spots in this category are taken. Ask us to be told when one opens.',
        '此分類的 3 個贊助版位都已售出。歡迎聯絡我們，有空位時會通知你。'
      ),
      409
    );
  }

  const founding = Boolean(state?.foundingPrice);
  const amountCents = listingPlanPriceCents(offer, founding);
  const metadata = {
    checkout_kind: CHECKOUT_KIND,
    checkout_ref: randomUUID(),
    plan_id: offer.planId,
    plan_interval: offer.interval,
    business_id: business.id,
    business_slug: business.slug,
    owner_profile_id: input.profileId,
    founding: founding ? 'true' : 'false',
    price_cents: String(amountCents),
    scope_category: offer.planId === 'sponsored-category' ? business.categorySlug : '',
  };

  if (availability.mode === 'mock') {
    await mockDirectoryCheckout(metadata);

    return {
      message: 'Test plan turned on in local development mode. No Stripe charge was created.',
      mode: 'redirect',
      url: dashboardReturnUrl(locale, business.slug, 'mock', input.baseUrl),
    };
  }

  const stripe = getStripeClient();
  if (!stripe || !isStripeConfigured()) {
    throw new ListingPlanError(
      text(locale, 'Online plan checkout is not set up yet.', '線上購買方案尚未開放。'),
      503
    );
  }

  const name = listingPlanNames[offer.planId].en;
  const term = offer.interval === 'year' ? '1 year' : '1 month';
  const url = await createReservedDirectoryCheckout(stripe, {
    mode: 'payment',
    success_url: stripeSuccessUrl(locale, business.slug, input.baseUrl),
    cancel_url: dashboardReturnUrl(locale, business.slug, 'cancelled', input.baseUrl),
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amountCents,
          product_data: {
            name: `${name} (${term})`,
            description: [
              business.name_en,
              business.city,
              offer.planId === 'sponsored-category' ? business.categoryName : '',
              // "Sponsor" only belongs to the Sponsored spot; Enhanced is not a paid placement.
              founding ? 'Founding price' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          },
        },
      },
    ],
    metadata,
    customer_email: input.userEmail ?? undefined,
    // Chinese-speaking owners pay on a Traditional Chinese checkout page.
    locale: locale === 'zh' ? 'zh-TW' : 'en',
  }).catch((error) => {
    if (error instanceof DirectoryCheckoutInProgress) {
      throw new ListingPlanError(text(locale,
        'A checkout for this plan is already open or awaiting confirmation. Check your dashboard before paying again.',
        '這個方案已有結帳或等待確認的付款。請先查看商家帳戶，請勿重複付款。'), 409);
    }
    throw error;
  });
  return { message: 'Plan checkout created.', mode: 'redirect', url };
}

const CHECKOUT_SESSION_ID_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9]{1,250}$/;

// Saves the plan when the owner comes back from Stripe Checkout, so a paid
// plan never depends only on the webhook arriving (#449). It runs the same
// save as the webhook, and whichever comes second does nothing. Only the
// owner the checkout was made for can trigger it.
export async function confirmListingPlanCheckoutForProfile(input: {
  checkoutSessionId: string;
  businessSlug?: string;
  profileId: string;
}): Promise<ListingPlanCheckoutOutcome> {
  if (!CHECKOUT_SESSION_ID_PATTERN.test(input.checkoutSessionId) ||
      !input.checkoutSessionId.startsWith(`cs_${stripeKeyMode()}_`) || !isDataServiceConfigured()) {
    return 'ignored';
  }

  // Only retrieve sessions that this owner actually started on this site.
  const { data: receipt, error } = await requireServiceClient().from('directory_checkout_receipts')
    .select('session_id,owner_profile_id')
    .eq('session_id', input.checkoutSessionId)
    .eq('owner_profile_id', input.profileId)
    .eq('kind', CHECKOUT_KIND)
    .eq('mode', stripeKeyMode())
    .maybeSingle();
  if (error || !receipt || receipt.owner_profile_id !== input.profileId) return 'ignored';

  const stripe = getStripeClient();
  if (!stripe) {
    return 'ignored';
  }

  const session = await stripe.checkout.sessions.retrieve(input.checkoutSessionId);
  if (session.id !== input.checkoutSessionId || session.metadata?.owner_profile_id !== input.profileId ||
      (input.businessSlug && session.metadata.business_slug !== input.businessSlug)) {
    return 'ignored';
  }

  return settleDirectoryCheckout(CHECKOUT_KIND, session);
}

export async function handleListingPlanStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      await settleDirectoryCheckout(CHECKOUT_KIND, event.data.object as Stripe.Checkout.Session, event.type);
      break;
    default:
      break;
  }
}

// Founding spots left per plan, counted exactly the way checkout decides the
// founding price (businesses with a founding row, refunded ones included), so
// the number on /advertise never promises a price checkout won't give.
// Undefined when the plans table can't be read: then no counter is shown.
export async function getFoundingSpotsLeft(): Promise<Record<ListingPlanId, number> | undefined> {
  if (!(await isListingPlansSchemaReady())) {
    return undefined;
  }

  try {
    const rows = await listFoundingRows();
    return Object.fromEntries(
      listingPlanIds.map((planId) => [
        planId,
        Math.max(0, LISTING_PLAN_FOUNDING_LIMIT - countFoundingBusinesses(rows, planId)),
      ])
    ) as Record<ListingPlanId, number>;
  } catch (error) {
    console.error('[listing-plans] Unable to count founding spots:', error);
    return undefined;
  }
}

export type AdminListingPlan = {
  id: string;
  businessSlug: string;
  businessName: string;
  planId: ListingPlanId;
  interval: ListingPlanInterval;
  amountCents: number;
  founding: boolean;
  scopeCategory: string | null;
  startsAt: string;
  endsAt: string;
  live: boolean;
};

// Plans that have not ended yet, newest first, for the admin page.
export async function getAdminListingPlans(limit = 50): Promise<AdminListingPlan[]> {
  if (!(await isListingPlansSchemaReady())) {
    return [];
  }

  const now = new Date();
  const { data, error } = await requireServiceClient()
    .from(LISTING_PLAN_TABLE)
    .select('*, business:businesses (slug, name_en)')
    .eq('status', 'active')
    .gt('ends_at', now.toISOString())
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return (data as Array<ListingPlanRow & { business?: { slug: string; name_en: string } | null }>).filter(isCurrentDirectoryContract).map(
    (row) => ({
      id: row.id,
      businessSlug: row.business?.slug ?? '',
      businessName: row.business?.name_en ?? row.business_id,
      planId: row.plan_id,
      interval: row.billing_interval,
      amountCents: row.amount_cents,
      founding: row.founding,
      scopeCategory: row.scope_category,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      live: isListingPlanRowLive(row, now),
    })
  );
}
