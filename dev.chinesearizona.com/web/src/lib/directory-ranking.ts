import { compareMostPopularDirectoryBusinesses } from '@/lib/directory-highlights';
import {
  hasGeneratedDirectoryCopy,
  hasPlaceholderDomain,
  hasPlaceholderPhone,
  hasSubstantialDirectoryCopy,
} from '@/lib/directory-visibility';
import { hasOwnerClaim } from '@/lib/listing-trust';
import type { Business, Locale } from '@/lib/types';

// Undated listings follow dated ones. Treating an unknown date as a tie
// with every known date can produce cycles when a third record is present.
export function compareLastUpdated(left: Business, right: Business): number {
  const a = Date.parse(left.lastUpdated);
  const b = Date.parse(right.lastUpdated);
  if (Number.isFinite(a) && Number.isFinite(b)) return b - a;
  return Number(Number.isFinite(b)) - Number(Number.isFinite(a));
}

export function compareFeaturedSignals(left: Business, right: Business, usePaidPromotion = false): number {
  const mostPopularDelta = compareMostPopularDirectoryBusinesses(left, right);
  if (mostPopularDelta !== 0) {
    return mostPopularDelta;
  }

  if (usePaidPromotion) {
    const leftPaidCampaign = left.activeDirectoryAdCampaign;
    const rightPaidCampaign = right.activeDirectoryAdCampaign;
    const paidCampaignDelta = Number(Boolean(rightPaidCampaign)) - Number(Boolean(leftPaidCampaign));
    if (paidCampaignDelta !== 0) {
      return paidCampaignDelta;
    }

    if (leftPaidCampaign && rightPaidCampaign) {
      const remainingBudgetDelta =
        rightPaidCampaign.remainingBudgetCents - leftPaidCampaign.remainingBudgetCents;
      if (remainingBudgetDelta !== 0) {
        return remainingBudgetDelta;
      }

      const activationDelta =
        new Date(rightPaidCampaign.startsAt).getTime() - new Date(leftPaidCampaign.startsAt).getTime();
      if (activationDelta !== 0) {
        return activationDelta;
      }
    }
  }

  const featuredDelta = Number(right.featured) - Number(left.featured);
  if (featuredDelta !== 0) {
    return featuredDelta;
  }

  const trustedDelta =
    Number(right.verificationState !== 'unverified') - Number(left.verificationState !== 'unverified');
  if (trustedDelta !== 0) {
    return trustedDelta;
  }

  const sponsoredDelta =
    Number(Boolean(right.legacySponsored ?? right.sponsored)) -
    Number(Boolean(left.legacySponsored ?? left.sponsored));
  if (sponsoredDelta !== 0) {
    return sponsoredDelta;
  }

  return 0;
}

function hasCjkText(value?: string | null): boolean {
  return Boolean(value && /[\u3400-\u9fff]/.test(value));
}

// How complete a listing is, for ordering: a phone, a website, opening hours
// and a real description in the page's language (one point each).
const listingDetailScoreCache: Record<Locale, WeakMap<Business, number>> = {
  en: new WeakMap(),
  zh: new WeakMap(),
};
const listingNameCollator = new Intl.Collator('en', { sensitivity: 'base' });

export function listingDetailScore(business: Business, locale: Locale = 'en'): number {
  const cached = listingDetailScoreCache[locale].get(business);
  if (cached !== undefined) {
    return cached;
  }

  const hasPhone = Boolean(business.phone && !hasPlaceholderPhone(business.phone));
  const hasWebsite = Boolean(business.website && !hasPlaceholderDomain(business.website));
  const hasHours = business.hours.length > 0;
  const hasDescription =
    !hasGeneratedDirectoryCopy(business) &&
    (locale === 'zh' ? hasCjkText(business.description.zh) : hasSubstantialDirectoryCopy(business));

  const score = Number(hasPhone) + Number(hasWebsite) + Number(hasHours) + Number(hasDescription);
  listingDetailScoreCache[locale].set(business, score);
  return score;
}

// The order after hand-picked, paid and Sponsored signals (issue #478): listings
// an owner has claimed, then more complete listings, then name. Ratings never
// order listings: the stored numbers were copied from Google, not collected here.
export function compareListingsByOwnerAndDetail(left: Business, right: Business, locale: Locale = 'en'): number {
  const ownerDelta = Number(hasOwnerClaim(right)) - Number(hasOwnerClaim(left));
  if (ownerDelta !== 0) {
    return ownerDelta;
  }

  const detailDelta = listingDetailScore(right, locale) - listingDetailScore(left, locale);
  if (detailDelta !== 0) {
    return detailDelta;
  }

  const nameDelta = listingNameCollator.compare(left.name.en, right.name.en);
  if (nameDelta) return nameDelta;
  // Multiple branches can share the same display name, owner and score.
  // Use the stable URL key so pagination is independent of load order.
  return left.slug < right.slug ? -1 : left.slug > right.slug ? 1 : 0;
}
