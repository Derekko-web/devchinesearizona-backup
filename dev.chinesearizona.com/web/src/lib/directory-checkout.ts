import 'server-only';

import type Stripe from 'stripe';

import { getBusinessDirectoryOverride } from '@/lib/business-directory-overrides';
import { invalidateDirectoryCache } from '@/lib/directory-cache';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import type { ListingPlanCheckoutOutcome } from '@/lib/listing-plan-offers';
import { siteUrl } from '@/lib/seo';
import { defaultSiteProfile } from '@/lib/site-config';
import { getDataServiceClient } from '@/lib/directory-database';

type CheckoutMode = 'test' | 'live';
type CheckoutKind = 'listing_plan' | 'directory_ad';
type Metadata = Record<string, string>;
type CheckoutAction = 'paid' | 'pending' | 'failed' | 'cancelled';

// A forwarding header cannot send a signed-in owner or a session identifier
// to an arbitrary return host.
export function checkoutOrigin(baseUrl = siteUrl) {
  const url = new URL(baseUrl);
  if (url.origin === siteUrl ||
      (url.protocol === 'https:' && !url.port && defaultSiteProfile.domains.includes(url.hostname)) ||
      (process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
    return url.origin;
  }
  return siteUrl;
}

export function stripeKeyMode(): CheckoutMode | undefined {
  const key = process.env.STRIPE_SECRET_KEY;
  if (key?.startsWith('sk_live_')) return 'live';
  if (key?.startsWith('sk_test_')) return 'test';
  return undefined;
}

// Mode comes only from the server. Keep checkout off until an operator has
// enabled the same mode as the installed key and tested the webhook.
export function directoryCheckoutEnabled() {
  const mode = stripeKeyMode();
  return !isReadOnlyDirectory() && Boolean(mode && mode === process.env.DIRECTORY_CHECKOUT_MODE);
}

export function isDirectoryAdsMockModeEnabled() {
  return process.env.NODE_ENV !== 'production' && !process.env.STRIPE_SECRET_KEY &&
    !isReadOnlyDirectory() && /^(1|true|yes)$/i.test(process.env.DIRECTORY_ADS_DEV_MODE?.trim() ?? '');
}

// Disabling new sales must not make existing owner contracts disappear.
// Sandbox and mock terms belong only in their explicitly selected environments.
export function directoryContractMode() {
  if (isDirectoryAdsMockModeEnabled()) return 'mock';
  if (directoryCheckoutEnabled() && stripeKeyMode() === 'test') return 'test';
  return 'live';
}

// Keep in sync with public.directory_contract_mode(text). A null session
// denotes a pre-Checkout, manually granted term. Unknown identifiers fail closed.
export function isCurrentDirectoryContract(row: { stripe_checkout_session_id?: string | null }) {
  const session = row.stripe_checkout_session_id;
  const mode = directoryContractMode();
  if (session === null) return mode === 'live';
  return Boolean(session?.startsWith(mode === 'mock' ? 'mock_' : `cs_${mode}_`));
}

export function checkoutOwnerEligible(row: {
  slug: string;
  status?: string | null;
  verification_state?: string | null;
}) {
  const override = getBusinessDirectoryOverride(row.slug)?.status;
  return row.status === 'live' && (!override || override === 'live') &&
    (row.verification_state === 'claimed' || row.verification_state === 'editor_verified');
}

async function applyCheckout(event: Record<string, unknown>): Promise<string> {
  const client = getDataServiceClient();
  if (!client || isReadOnlyDirectory()) throw new Error('Payment storage unavailable.');
  const { data, error } = await client.rpc('apply_directory_checkout', { p_event: event });
  if (error || typeof data !== 'string') throw new Error('Unable to record payment.');
  if (data === 'saved' || event.action === 'refund') invalidateDirectoryCache();
  return data;
}

export async function directoryCheckoutReady() {
  try {
    return (await applyCheckout({ action: 'ready' })) === 'ready_v2';
  } catch {
    return false;
  }
}

function intentId(value: string | { id: string } | null): string | undefined {
  return typeof value === 'string' ? value : value?.id;
}

function paymentFields(metadata: Metadata) {
  const plan = metadata.checkout_kind === 'listing_plan';
  const override = getBusinessDirectoryOverride(metadata.business_slug)?.status;
  return {
    kind: metadata.checkout_kind,
    checkout_ref: metadata.checkout_ref,
    business_id: metadata.business_id,
    business_slug: metadata.business_slug,
    owner_profile_id: metadata.owner_profile_id,
    amount_cents: Number(plan ? metadata.price_cents : metadata.budget_cents),
    eligible: !override || override === 'live',
    plan_id: plan ? metadata.plan_id : undefined,
    billing_interval: plan ? metadata.plan_interval : undefined,
    founding: plan ? metadata.founding === 'true' : undefined,
    scope_category: metadata.scope_category || undefined,
    scope_city: metadata.scope_city,
    campaign_id: metadata.campaign_id,
  };
}

function sessionMode(session: Stripe.Checkout.Session) {
  const mode = stripeKeyMode();
  if (!mode || session.livemode !== (mode === 'live') || !session.id.startsWith(`cs_${mode}_`)) {
    throw new Error('Unexpected checkout mode.');
  }
  return mode;
}

export class DirectoryCheckoutInProgress extends Error {}

// Acquire the database reservation before creating any payable session. The
// same key is used if the SDK retries. A timeout is ambiguous, so only a
// verified terminal event or a reconciled operator decision releases the hold.
export async function createReservedDirectoryCheckout(
  stripe: Stripe,
  params: Stripe.Checkout.SessionCreateParams & { metadata: Metadata }
) {
  const { metadata } = params;
  const fields = paymentFields(metadata);
  const mode = stripeKeyMode();
  if (!mode || !directoryCheckoutEnabled()) throw new Error('Checkout unavailable.');
  const expiresAt = Math.floor(Date.now() / 1000) + 31 * 60;
  const reservation = await applyCheckout({
    ...fields, mode, action: 'prepare', expires_at: new Date(expiresAt * 1000).toISOString(),
  });
  if (reservation === 'busy') throw new DirectoryCheckoutInProgress();
  if (reservation !== 'created') throw new Error('Checkout unavailable.');

  const session = await stripe.checkout.sessions.create({
    ...params,
    expires_at: expiresAt,
    payment_intent_data: { metadata: { checkout_ref: metadata.checkout_ref } },
  }, { idempotencyKey: `directory-${metadata.checkout_ref}` });

  // Never expire a session belonging to a different order or credential set.
  if (sessionMode(session) !== mode || session.metadata?.checkout_ref !== metadata.checkout_ref) {
    throw new Error('Unexpected checkout reference.');
  }
  try {
    if (!session.url || session.status !== 'open' || session.mode !== 'payment' ||
        session.currency !== 'usd' || session.amount_total !== fields.amount_cents ||
        session.expires_at !== expiresAt) {
      throw new Error('Unexpected checkout details.');
    }
    const state = await applyCheckout({
      ...fields, mode, action: 'bind', session_id: session.id,
      expires_at: new Date(session.expires_at * 1000).toISOString(),
    });
    if (state !== 'created') throw new Error('Checkout unavailable.');
    return session.url;
  } catch (error) {
    // If binding failed, keep the URL private and try to close the session.
    // Its signed expiry webhook can match the provisional receipt by reference.
    if (session.status === 'open') {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch {
        console.error('[directory-checkout] Could not confirm expiration. Reconcile the held checkout.');
      }
    }
    throw error;
  }
}

export async function mockDirectoryCheckout(metadata: Metadata) {
  if (!isDirectoryAdsMockModeEnabled()) {
    throw new Error('Local payment simulation is disabled.');
  }
  const state = await applyCheckout({
    ...paymentFields(metadata), mode: 'mock', action: 'mock',
    session_id: `mock_${metadata.checkout_ref}`, payment_intent_id: `mock_pi_${metadata.checkout_ref}`,
  });
  if (state !== 'saved') throw new Error('Unable to save local test checkout.');
}

function sessionAction(session: Stripe.Checkout.Session, eventType?: string): CheckoutAction | undefined {
  if (eventType === 'checkout.session.async_payment_failed') {
    return session.status === 'complete' && session.payment_status === 'unpaid' ? 'failed' : undefined;
  }
  if (eventType === 'checkout.session.expired' || session.status === 'expired') {
    return session.status === 'expired' && session.payment_status === 'unpaid' ? 'cancelled' : undefined;
  }
  if (session.status !== 'complete') return undefined;
  if (session.payment_status === 'paid') return 'paid';
  if (session.payment_status === 'unpaid') return 'pending';
  return undefined;
}

export async function settleDirectoryCheckout(
  kind: CheckoutKind,
  session: Stripe.Checkout.Session,
  eventType?: string
): Promise<ListingPlanCheckoutOutcome> {
  const metadata = session.metadata;
  if (!metadata || metadata.checkout_kind !== kind || !metadata.checkout_ref) return 'ignored';
  const fields = paymentFields(metadata);
  const action = sessionAction(session, eventType);
  const intent = intentId(session.payment_intent);
  if (!action || session.mode !== 'payment' || session.currency !== 'usd' ||
      !fields.owner_profile_id || !fields.business_id || !fields.business_slug ||
      !Number.isSafeInteger(fields.amount_cents) || fields.amount_cents <= 0 ||
      session.amount_total !== fields.amount_cents || (action === 'paid' && !intent)) {
    throw new Error('Unexpected checkout details.');
  }
  const state = await applyCheckout({
    ...fields, action, mode: sessionMode(session), session_id: session.id, payment_intent_id: intent,
  });
  switch (state) {
    case 'saved':
    case 'duplicate':
    case 'failed':
    case 'cancelled':
    case 'pending':
    case 'refunded':
    case 'review':
    case 'ignored':
      return state;
    default:
      throw new Error('Unexpected payment state.');
  }
}

export async function recordDirectoryRefund(charge: Stripe.Charge) {
  const intent = intentId(charge.payment_intent);
  if (!intent || charge.currency !== 'usd') return;
  const mode = stripeKeyMode();
  if (!mode || charge.livemode !== (mode === 'live') || !Number.isSafeInteger(charge.amount_refunded) ||
      charge.amount_refunded <= 0 || charge.amount_refunded > charge.amount) {
    throw new Error('Unexpected refund details.');
  }
  await applyCheckout({
    action: 'refund', mode,
    checkout_ref: charge.metadata?.checkout_ref,
    payment_intent_id: intent,
    amount_cents: charge.amount,
    // Cumulative amount on the charge, so an older refund cannot undo a newer one.
    refunded_cents: charge.amount_refunded,
  });
}
