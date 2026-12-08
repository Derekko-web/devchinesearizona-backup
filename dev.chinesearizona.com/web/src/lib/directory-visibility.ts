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

  const digits = phone.replace(/\D/g, '');
  return digits.includes('555');
}

export function hasPublicContactMethod(business: Business): boolean {
  return Boolean(
    (business.phone && !hasPlaceholderPhone(business.phone)) ||
      (business.website && !hasPlaceholderDomain(business.website)) ||
      business.email?.trim()
  );
}

export function hasPublicLocation(business: Business): boolean {
  return Boolean(
    business.address ||
      business.serviceAreaText ||
      (business.verificationState === 'claimed' && business.city.trim())
  );
}

export function isPublicDirectoryBusiness(business: Business): boolean {
  if (!['live', 'stale'].includes(business.status ?? 'pending_review')) {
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

  return business.verificationState === 'editor_verified';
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
  if (!isPublicDirectoryBusiness(business)) {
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
