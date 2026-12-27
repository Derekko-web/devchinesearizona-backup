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
  // Keep a newer reviewed bilingual pair intact. A legacy override can
  // supply missing or placeholder English. It cannot replace only half
  // of a complete translation after a later staff or owner correction.
  if (current.en.trim() && current.zh?.trim() && current.zh !== current.en &&
      /[㐀-鿿]/.test(current.zh) && !isPlaceholderCopy(current.en) && !isPlaceholderCopy(current.zh)) {
    return current;
  }
  const nextChinese =
    current.zh && current.zh !== current.en && !isPlaceholderCopy(current.zh) ? current.zh : nextEnglish;

  return {
    en: nextEnglish,
    zh: nextChinese,
  };
}

export function getBusinessDirectoryOverride(slug: string): BusinessDirectoryOverride | undefined {
  const override = Object.hasOwn(businessDirectoryOverrides, slug) ? businessDirectoryOverrides[slug] : undefined;
  return editorialHolds.has(slug) ? { ...override, status: 'suppressed' } : override;
}

// Do not turn a conflicting address into a pin, a guessed route or a postal address.
export function needsAddressConfirmation(slug?: string): boolean {
  return Boolean(slug && getBusinessDirectoryOverride(slug)?.holdAddress);
}

// Time-independent holds survive an outdated import or backup. Remove a hold
// only after a reviewer confirms reopening, the contact or the owner claim.
export const directoryEditorialHolds = [
  '81-hong-kong-cafe-tucson',
  'asian-garden-express-glendale',
  'bao-chow-tempe',
  'bido-cafe',
  'chang-s-chinese-buffet-glendale',
  'chili-rush-mesa',
  'china-magic-noodle-house-chandler',
  'china-village-phoenix',
  'diamond-chinese-restaurant-phoenix',
  'fu-jing-funding-llc-mesa',
  'kwan-s-sampan-restaurant-mesa',
  'nan-zhou-hand-drawn-noodle-house-mesa',
  'ramen-hood-chandler',
  'szechuan-chinese-glendale',
  'tipsy-chicken-mesa',
  'yu-tian-xia-hot-pot-mesa',
] as const;
const editorialHolds = new Set<string>(directoryEditorialHolds);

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
