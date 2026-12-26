import { NextRequest, NextResponse } from 'next/server';

import { handleStripeWebhookRequest, InvalidStripeWebhook } from '@/lib/stripe-webhooks';

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ message: 'Missing Stripe signature.' }, { status: 400 });
  }

  try {
    const rawBody = await request.text();
    const event = await handleStripeWebhookRequest(rawBody, signature);
    return NextResponse.json({ received: true, type: event.type });
  } catch (error) {
    if (error instanceof InvalidStripeWebhook) {
      return NextResponse.json({ message: 'Invalid Stripe webhook.' }, { status: 400 });
    }
    // A settlement write or service configuration failure is retryable. Do
    // not echo processor details, raw payloads or database errors to clients.
    return NextResponse.json({ message: 'Unable to process Stripe webhook.' }, { status: 503 });
  }
}
