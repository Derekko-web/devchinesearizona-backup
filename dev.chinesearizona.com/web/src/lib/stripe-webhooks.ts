import { handleDirectoryAdStripeEvent } from '@/lib/directory-ads';
import { recordDirectoryRefund, stripeKeyMode } from '@/lib/directory-checkout';
import { handleListingPlanStripeEvent } from '@/lib/listing-plans';
import { getStripeClient, getStripeWebhookSecret } from '@/lib/stripe';

export class InvalidStripeWebhook extends Error {}

export async function handleStripeWebhookRequest(rawBody: string, signature: string) {
  const stripe = getStripeClient();
  const secret = getStripeWebhookSecret();
  const mode = stripeKeyMode();

  if (!stripe || !secret || !mode) {
    throw new Error('Stripe webhook verification is not configured.');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    throw new InvalidStripeWebhook();
  }
  if (event.livemode !== (mode === 'live')) throw new InvalidStripeWebhook();

  // A single charge can cover a new campaign, a top-up or a listing plan.
  if (event.type === 'charge.refunded') {
    await recordDirectoryRefund(event.data.object);
  } else {
    await handleDirectoryAdStripeEvent(event);
    await handleListingPlanStripeEvent(event);
  }
  return event;
}
