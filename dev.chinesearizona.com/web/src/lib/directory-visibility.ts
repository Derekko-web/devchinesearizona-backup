import { needsAddressConfirmation } from '@/lib/business-directory-overrides';
import { hasOwnerClaim } from '@/lib/listing-trust';
import { normalizePhoneDigits } from '@/lib/phone';
import type { Business } from '@/lib/types';

function hostnameFor(url?: string | null): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

export function hasPlaceholderDomain(url?: string | null): boolean {
  const hostname = hostnameFor(url);
  if (!hostname) {
    return false;
  }

  return (
    hostname === 'example.com' ||
    hostname.endsWith('.example') ||
    hostname.endsWith('.invalid') ||
    hostname.includes('placeholder')
  );
}

export function hasPlaceholderPhone(phone?: string | null): boolean {
  if (!phone) {
    return false;
  }

  // Match the exchange, not a substring of a real subscriber number.
  const digits = normalizePhoneDigits(phone.split(/(?:ext\.?|x|#)\s*\d+/i)[0]);
  return Boolean(digits && /^(?:\d{3})?555\d{4}$/.test(digits));
}

export function hasPublicContactMethod(business: Business): boolean {
  return Boolean(
    (business.phone && !hasPlaceholderPhone(business.phone)) ||
      (business.website && !hasPlaceholderDomain(business.website)) ||
      business.email?.trim()
  );
}

function hasReviewedOwner(business: Business): boolean {
  return business.verificationState === 'claimed' ||
    (business.verificationState === 'editor_verified' && hasOwnerClaim(business));
}

export function hasPublicLocation(business: Business): boolean {
  return Boolean(
    business.address?.trim() ||
      business.serviceAreaText?.trim() ||
      (hasReviewedOwner(business) && business.city.trim())
  );
}

export function isPublicDirectoryBusiness(business: Business): boolean {
  if (business.status !== 'live') {
    return false;
  }

  if (hasPlaceholderPhone(business.phone) || hasPlaceholderDomain(business.website)) {
    return false;
  }

  if (!hasPublicLocation(business)) {
    return false;
  }

  if (hasPublicContactMethod(business)) {
    return true;
  }

  // Approval links an owner without necessarily changing an imported listing's
  // verification state. Private verification contacts must never be required
  // for publication. Keep the stricter SEO and homepage checks below.
  return business.verificationState === 'editor_verified' || business.verificationState === 'claimed';
}

export function hasGeneratedDirectoryCopy(business: Business): boolean {
  const copy = `${business.shortDescription.en} ${business.description.en}`;
  return /generated from plaza directory sources|direct business contact details may still be incomplete/i.test(copy);
}

export function hasSubstantialDirectoryCopy(business: Business): boolean {
  const normalizedDescription = business.description.en.replace(/\s+/g, ' ').trim();
  return normalizedDescription.length >= 180;
}

export function shouldNoIndexDirectoryBusiness(business: Business): boolean {
  if (needsAddressConfirmation(business.slug) || !isPublicDirectoryBusiness(business)) {
    return true;
  }

  if (hasGeneratedDirectoryCopy(business)) {
    return true;
  }

  if (!hasPublicContactMethod(business)) {
    return true;
  }

  return !hasSubstantialDirectoryCopy(business);
}

export function qualifiesForHomepageFeature(business: Business): boolean {
  if (needsAddressConfirmation(business.slug)) return false;
  return (
    (business.status ?? 'pending_review') === 'live' &&
    Boolean(
      (business.phone && !hasPlaceholderPhone(business.phone)) ||
        (business.website && !hasPlaceholderDomain(business.website))
    ) &&
    Boolean(business.address || business.serviceAreaText) &&
    (business.verificationState === 'claimed' || business.verificationState === 'editor_verified')
  );
}
