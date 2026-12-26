import businessDirectoryOverridesData from '@/data/business-directory-overrides.json';
import type { Business, DirectoryStatus } from '@/lib/types';

export type BusinessDirectoryOverride = {
  shortDescription?: string;
  description?: string;
  website?: string | null;
  holdAddress?: boolean;
  status?: DirectoryStatus;
  sourceUrls?: string[];
};

const PLACEHOLDER_COPY_PATTERNS = [
  /Owner-submitted directory listing approved by staff\./i,
  /AZ AANHPI Directory/i,
] as const;

export const businessDirectoryOverrides = businessDirectoryOverridesData as Record<
  string,
  BusinessDirectoryOverride
>;

function isPlaceholderCopy(value?: string | null): boolean {
  if (!value) {
    return false;
  }

  return PLACEHOLDER_COPY_PATTERNS.some((pattern) => pattern.test(value));
}

function resolveLocalizedOverrideText(
  current: Business['shortDescription'] | Business['description'],
  nextEnglish: string
) {
  const nextChinese =
    current.zh && current.zh !== current.en && !isPlaceholderCopy(current.zh) ? current.zh : nextEnglish;

  return {
    en: nextEnglish,
    zh: nextChinese,
  };
}

export function getBusinessDirectoryOverride(slug: string): BusinessDirectoryOverride | undefined {
  const override = businessDirectoryOverrides[slug];
  return editorialHolds.has(slug) ? { ...override, status: 'suppressed' } : override;
}

// Do not turn a conflicting address into a pin, a guessed route or a postal address.
export function needsAddressConfirmation(slug?: string): boolean {
  return Boolean(slug && getBusinessDirectoryOverride(slug)?.holdAddress);
}

// Time-independent holds survive an outdated import or backup. Remove a hold
// only after a reviewer confirms reopening, the contact or the owner claim.
const editorialHolds = new Set([
  'china-magic-noodle-house-chandler', // closed
  'china-village-phoenix', // closed
  '81-hong-kong-cafe-tucson', // disputed status and vendor support number
  'bido-cafe', // pending ownership review (#565)
]);

export function applyBusinessDirectoryOverride(business: Business): Business {
  const override = getBusinessDirectoryOverride(business.slug);
  const held = editorialHolds.has(business.slug);
  if (!override) {
    return held ? { ...business, status: 'suppressed' } : business;
  }

  const nextShortDescription = override.shortDescription
    ? resolveLocalizedOverrideText(business.shortDescription, override.shortDescription)
    : business.shortDescription;
  const nextDescription = override.description
    ? resolveLocalizedOverrideText(business.description, override.description)
    : business.description;

  return {
    ...business,
    ...(override.holdAddress ? { address: undefined, coordinates: undefined, serviceAreaText: business.city } : {}),
    website: override.website === null ? undefined : (override.website ?? business.website),
    shortDescription: nextShortDescription,
    description: nextDescription,
    status: held ? 'suppressed' : business.status === 'live' ? (override.status ?? business.status) : business.status,
  };
}
