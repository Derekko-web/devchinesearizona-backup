import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Stripe is configured to post to /api/shop/webhooks/stripe. The Shop was
// removed, but directory ad payments still arrive at that URL.
const WEBHOOK_URL = 'https://dev.chinesearizona.com/api/shop/webhooks/stripe';

const directoryAdEvent = {
  id: 'evt_test_directory_ad',
  livemode: false,
  type: 'checkout.session.completed',
  data: { object: { metadata: { checkout_kind: 'directory_ad' } } },
};

function mockStripe() {
  const constructEvent = vi.fn(() => directoryAdEvent);
  vi.doMock('@/lib/stripe', () => ({
    getStripeClient: () => ({ webhooks: { constructEvent } }),
    getStripeWebhookSecret: () => 'whsec_test',
  }));
  return constructEvent;
}

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_local');
  vi.resetModules();
  vi.clearAllMocks();
});

function request() {
  return new NextRequest(WEBHOOK_URL, { body: '{}', headers: { 'stripe-signature': 'test' }, method: 'POST' });
}

describe('Stripe webhook route', () => {
  it('verifies an offline SDK signature against the exact request body', async () => {
    const { default: Stripe } = await import('stripe');
    const stripe = new Stripe('sk_test_fixture');
    const secret = 'whsec_local_fixture';
    const payload = JSON.stringify(directoryAdEvent);
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
    vi.doMock('@/lib/stripe', () => ({ getStripeClient: () => stripe, getStripeWebhookSecret: () => secret }));
    const handleDirectoryAdStripeEvent = vi.fn();
    vi.doMock('@/lib/directory-ads', () => ({ handleDirectoryAdStripeEvent }));
    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    const send = (body: string) => POST(new NextRequest(WEBHOOK_URL, {
      body, headers: { 'stripe-signature': signature }, method: 'POST',
    }));
    expect((await send(payload)).status).toBe(200);
    expect((await send(payload + ' ')).status).toBe(400);
    expect(handleDirectoryAdStripeEvent).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid signatures and mismatched modes without disclosing private details', async () => {
    const constructEvent = mockStripe();
    const handleDirectoryAdStripeEvent = vi.fn();
    vi.doMock('@/lib/directory-ads', () => ({ handleDirectoryAdStripeEvent }));
    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    constructEvent.mockImplementationOnce(() => { throw new Error('private signature detail'); });
    const invalid = await POST(request());
    expect(invalid.status).toBe(400);
    expect(await invalid.text()).not.toContain('private');
    constructEvent.mockReturnValueOnce({ ...directoryAdEvent, livemode: true });
    expect((await POST(request())).status).toBe(400);
    expect(handleDirectoryAdStripeEvent).not.toHaveBeenCalled();
  });

  it('returns a retryable error without exposing storage details', async () => {
    mockStripe();
    vi.doMock('@/lib/directory-ads', () => ({
      handleDirectoryAdStripeEvent: vi.fn().mockRejectedValue(new Error('private database detail')),
    }));
    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    const failure = await POST(request());
    expect(failure.status).toBe(503);
    expect(await failure.text()).not.toContain('private');
  });

  it('sends a cumulative charge refund to the shared ledger once, without checkout calls', async () => {
    const constructEvent = mockStripe();
    constructEvent.mockReturnValueOnce({
      id: 'evt_refund', livemode: false, type: 'charge.refunded',
      data: { object: {
        amount: 10000, amount_refunded: 2500, currency: 'usd', livemode: false,
        metadata: { checkout_ref: 'fixture' }, payment_intent: { id: 'pi_test' },
      } },
    } as never);
    const rpc = vi.fn().mockResolvedValue({ data: 'partial_refund', error: null });
    vi.doMock('@/lib/supabase', () => ({ getSupabaseServiceClient: () => ({ rpc }) }));
    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    expect((await POST(request())).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('apply_directory_checkout', { p_event: {
      action: 'refund', checkout_ref: 'fixture', mode: 'test', amount_cents: 10000, refunded_cents: 2500,
      payment_intent_id: 'pi_test',
    } });
  });

  it('delivers directory ad events posted to the existing webhook URL', async () => {
    const constructEvent = mockStripe();
    const handleDirectoryAdStripeEvent = vi.fn().mockResolvedValue(undefined);
    vi.doMock('@/lib/directory-ads', () => ({ handleDirectoryAdStripeEvent }));

    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    const response = await POST(
      new NextRequest(WEBHOOK_URL, {
        body: '{"id":"evt_test_directory_ad"}',
        headers: { 'stripe-signature': 't=1,v1=test' },
        method: 'POST',
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      received: true,
      type: 'checkout.session.completed',
    });
    expect(constructEvent).toHaveBeenCalledWith(
      '{"id":"evt_test_directory_ad"}',
      't=1,v1=test',
      'whsec_test'
    );
    expect(handleDirectoryAdStripeEvent).toHaveBeenCalledTimes(1);
    expect(handleDirectoryAdStripeEvent).toHaveBeenCalledWith(directoryAdEvent);
  });

  it('rejects requests without a Stripe signature', async () => {
    mockStripe();
    const handleDirectoryAdStripeEvent = vi.fn();
    vi.doMock('@/lib/directory-ads', () => ({ handleDirectoryAdStripeEvent }));

    const { POST } = await import('@/app/api/shop/webhooks/stripe/route');
    const response = await POST(new NextRequest(WEBHOOK_URL, { body: '{}', method: 'POST' }));

    expect(response.status).toBe(400);
    expect(handleDirectoryAdStripeEvent).not.toHaveBeenCalled();
  });
});
