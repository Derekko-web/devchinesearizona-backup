// Yearly and monthly listing plans sold with Stripe Checkout (issue #408).
// This module has no server dependencies so the dashboard panel can use it.
//
// Plans are prepaid terms: one payment buys one month or one year, and the plan
// turns itself off when the term ends. Buying again while a plan is running adds
// the new term after the current one. Nothing renews automatically, so there is
// nothing to cancel, which matches the published refund terms.

import type { Locale } from '@/lib/types';

export const listingPlanIds = ['enhanced-listing', 'sponsored-category'] as const;
export type ListingPlanId = (typeof listingPlanIds)[number];

export const listingPlanIntervals = ['month', 'year'] as const;
export type ListingPlanInterval = (typeof listingPlanIntervals)[number];

// Founding prices go to the first 10 businesses on each plan, and a founding
// business keeps its founding price when it renews.
export const LISTING_PLAN_FOUNDING_LIMIT = 10;

// A category page has three labeled sponsored spots, so no more than three
// businesses can hold the sponsored category plan in one category at a time.
export const SPONSORED_CATEGORY_PLAN_LIMIT = 3;

export type ListingPlanOffer = {
  planId: ListingPlanId;
  interval: ListingPlanInterval;
  priceCents: number;
  foundingPriceCents: number;
};

// Launch prices approved by Derek on Nov 25, 2026. They must match
// getAdvertisePlans() in advertise.ts (a test checks this).
export const listingPlanOffers: readonly ListingPlanOffer[] = [
  { planId: 'enhanced-listing', interval: 'year', priceCents: 19_900, foundingPriceCents: 9_900 },
  { planId: 'sponsored-category', interval: 'month', priceCents: 5_900, foundingPriceCents: 2_950 },
  { planId: 'sponsored-category', interval: 'year', priceCents: 59_000, foundingPriceCents: 29_500 },
];

export const listingPlanNames: Record<ListingPlanId, { en: string; zh: string }> = {
  'enhanced-listing': { en: 'Enhanced listing', zh: '進階商家頁' },
  'sponsored-category': { en: 'Sponsored category spot', zh: '分類贊助版位' },
};

export function isListingPlanId(value: unknown): value is ListingPlanId {
  return typeof value === 'string' && listingPlanIds.includes(value as ListingPlanId);
}

export function isListingPlanInterval(value: unknown): value is ListingPlanInterval {
  return typeof value === 'string' && listingPlanIntervals.includes(value as ListingPlanInterval);
}

export function findListingPlanOffer(
  planId: ListingPlanId,
  interval: ListingPlanInterval
): ListingPlanOffer | undefined {
  return listingPlanOffers.find((offer) => offer.planId === planId && offer.interval === interval);
}

export function getListingPlanOffers(planId: ListingPlanId): ListingPlanOffer[] {
  return listingPlanOffers.filter((offer) => offer.planId === planId);
}

export function listingPlanPriceCents(offer: ListingPlanOffer, founding: boolean): number {
  return founding ? offer.foundingPriceCents : offer.priceCents;
}

// Adds one calendar month or year in UTC. A start on the 31st that lands in a
// shorter month ends on that month's last day instead of rolling into the next.
export function addListingPlanTerm(start: Date, interval: ListingPlanInterval): Date {
  const year = start.getUTCFullYear() + (interval === 'year' ? 1 : 0);
  const month = start.getUTCMonth() + (interval === 'month' ? 1 : 0);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const end = new Date(start.getTime());
  end.setUTCFullYear(year, month, Math.min(start.getUTCDate(), lastDay));
  return end;
}

export function qualifiesForFoundingPrice(input: {
  businessAlreadyFounding: boolean;
  foundingBusinessCount: number;
}): boolean {
  return input.businessAlreadyFounding || input.foundingBusinessCount < LISTING_PLAN_FOUNDING_LIMIT;
}

export function formatListingPlanUsd(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function listingPlanTermLabel(interval: ListingPlanInterval, locale: Locale): string {
  if (locale === 'zh') {
    return interval === 'year' ? '1 年' : '1 個月';
  }

  return interval === 'year' ? '1 year' : '1 month';
}

// What happened to a checkout reported by the webhook or by the owner's
// return from Stripe: the plan was saved now, was already saved, waits for a
// delayed payment, or the session was not a usable plan purchase (#449).
export type ListingPlanCheckoutOutcome =
  | 'saved' | 'duplicate' | 'pending' | 'ignored' | 'failed' | 'cancelled' | 'refunded' | 'review';

// The note an owner sees on the dashboard after Stripe Checkout sends them
// back. `outcome` is unknown when the return could not be checked.
export function listingPlanReturnMessage(
  returned: 'success' | 'cancelled',
  outcome: ListingPlanCheckoutOutcome | undefined,
  locale: Locale
): { message: string; tone: 'error' | 'success' | 'pending' } {
  const zh = locale === 'zh';
  // A factual next step after paying (#587), with no timing promise. The two
  // sections it names are on the same dashboard page.
  const nextStep = zh
    ? '接下來，可以在這一頁的「商家資料」與「商家照片」加入照片和介紹。'
    : 'Next, add your photos and description in the Listing details and Business photos sections on this page.';
  if (returned === 'cancelled' || outcome === 'cancelled') {
    return {
      tone: 'error',
      message: zh ? '已離開結帳頁或結帳已過期。請查看下方的方案狀態。' : 'Checkout was closed or expired. Check your plan status below.',
    };
  }
  if (outcome === 'saved' || outcome === 'duplicate') {
    return {
      tone: 'success',
      message: zh
        ? `已確認付款。請在下方查看方案期限。${nextStep}`
        : `Payment confirmed. Check your plan dates below. ${nextStep}`,
    };
  }
  if (outcome === 'pending') {
    return {
      tone: 'pending',
      message: zh
        ? '仍在等待付款確認。款項入帳後才會啟用方案，請勿重複付款。'
        : 'Payment is still processing. Your plan starts after payment clears. Please do not pay again.',
    };
  }
  if (outcome === 'refunded') {
    return { tone: 'error', message: zh ? '這筆付款已退款，對應的方案已取消。' : 'This payment was refunded and its plan term was cancelled.' };
  }
  if (outcome === 'failed') {
    return { tone: 'error', message: zh ? '付款失敗，尚未新增方案。' : 'Payment failed. No new plan was added.' };
  }
  if (outcome === 'review') {
    return {
      tone: 'error',
      message: zh
        ? '款項已入帳，商家資格需要重新審核。請聯絡我們，請勿重複付款。'
        : 'Payment received. The listing needs review. Contact us before paying again.',
    };
  }
  return {
    tone: 'error',
    message: zh
      ? '目前無法確認付款。請先查看方案狀態或聯絡我們，請勿重複付款。'
      : 'We could not confirm payment. Check your plan or contact us before paying again.',
  };
}

// A deliberately small owner view. Never send payment IDs or session
// references to the client.
export type OwnerPlanPayment = {
  state: 'created' | 'pending' | 'failed' | 'cancelled' | 'paid' | 'partial_refund' | 'refunded' | 'review';
  amountCents: number;
  refundedCents: number;
  test: boolean;
};

export function isUnresolvedPlanPayment(state?: OwnerPlanPayment['state']) {
  return state === 'created' || state === 'pending' || state === 'review';
}

export function ownerPlanPaymentLabel(payment: OwnerPlanPayment, locale: Locale) {
  const amount = formatListingPlanUsd(payment.amountCents);
  const refund = formatListingPlanUsd(payment.refundedCents);
  const zh = locale === 'zh';
  const prefix = payment.test ? (zh ? '測試 · ' : 'Test · ') : '';
  const labels = {
    created: zh ? `${amount} 結帳尚未確認，請勿重複付款。` : `${amount} checkout awaiting confirmation. Please do not pay again.`,
    pending: zh ? `${amount} 付款處理中，請勿重複付款。` : `${amount} payment pending. Please do not pay again.`,
    review: zh ? `已收到 ${amount}，請聯絡我們確認商家資格。` : `${amount} received. Contact us to review listing eligibility.`,
    failed: zh ? '上次付款失敗，尚未新增方案。' : 'Last payment failed. No new term was added.',
    cancelled: zh ? '上次結帳已關閉。' : 'Last checkout closed.',
    paid: zh ? `上次付款 ${amount}` : `Last payment · ${amount}`,
    partial_refund: zh ? `已退還 ${refund}（原付款 ${amount}）。` : `${refund} refunded from a ${amount} payment.`,
    refunded: zh ? `已全額退款 ${refund}。` : `${refund} fully refunded.`,
  };
  return prefix + labels[payment.state];
}

// What the owner dashboard needs to show one plan for one listing.
export type ListingPlanOwnerState = {
  planId: ListingPlanId;
  // End of the last paid term, when one is running or queued.
  activeUntil?: string;
  payment?: OwnerPlanPayment;
  paymentsUnavailable?: boolean;
  // Whether a new purchase gets the founding price.
  foundingPrice: boolean;
  // Sponsored category only: all spots in this listing's category are taken.
  soldOut: boolean;
};
