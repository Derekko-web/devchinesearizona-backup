import { formatLanguageList } from '@/lib/i18n';
import type { Business, Locale, LocalizedText } from '@/lib/types';

// What the site may say about a listing (CEO decisions, 2026-11-27, issue #457).
//
// - Star ratings and review counts: shown only when they come from reviews
//   collected on our own site. We collect none yet, so pages show none and emit
//   no aggregateRating. The stored rating / review_count numbers were copied
//   from Google on the old WordPress site; they stay in the data, unused.
// - "Verified": only when an owner has claimed the listing. Editors imported
//   most listings from public sources with verification_state 'editor_verified'
//   as a default, so that state alone is shown as "Listed from public sources".
// - "Bilingual" and Chinese-speaking wording: only when `languages` records a
//   Chinese spoken language. The `bilingual` column is not evidence.
//
// Who may buy a plan is a separate rule (verificationState !== 'unverified' in
// ListingPlanPanel and DirectoryAdCampaignPanel) and does not change here.

export type ListingTrustLevel = 'owner_verified' | 'public_sources' | 'unverified';

type TrustFields = Pick<Business, 'ownerProfileSlug' | 'verificationState'>;

export function hasOwnerClaim(business: TrustFields): boolean {
  return Boolean(business.ownerProfileSlug?.trim()) || business.verificationState === 'claimed';
}

export function getListingTrustLevel(business: TrustFields): ListingTrustLevel {
  if (hasOwnerClaim(business)) {
    return 'owner_verified';
  }

  return business.verificationState === 'editor_verified' ? 'public_sources' : 'unverified';
}

const listingTrustCopy: Record<ListingTrustLevel, { label: LocalizedText; explanation: LocalizedText }> = {
  owner_verified: {
    label: { en: 'Verified', zh: '認證商家' },
    explanation: {
      en: 'The business owner claimed this listing and we approved the claim.',
      zh: '業主已認領此商家頁面，並經我們審核通過。',
    },
  },
  public_sources: {
    label: { en: 'Listed from public sources', zh: '資料來自公開來源' },
    explanation: {
      en: "We put this listing together from public information, such as the business's own website and map listings. The owner has not confirmed it yet.",
      zh: '此頁資料整理自商家網站、地圖等公開資訊，尚未經業主確認。',
    },
  },
  unverified: {
    label: { en: 'Unverified', zh: '未驗證' },
    explanation: {
      en: 'We have not checked this listing yet.',
      zh: '我們尚未核對此商家頁面的資料。',
    },
  },
};

export function listingTrustLabel(level: ListingTrustLevel): LocalizedText {
  return listingTrustCopy[level].label;
}

export function listingTrustExplanation(level: ListingTrustLevel): LocalizedText {
  return listingTrustCopy[level].explanation;
}

// Discovery includes Chinese-language materials without a named language.
// For spoken-language claims, use namedChineseLanguages instead.
export const CHINESE_SPOKEN_LANGUAGE_VALUES = ['Mandarin', 'Cantonese', 'Taiwanese', 'Chinese'] as const;

const chineseSpokenLanguages = new Set(CHINESE_SPOKEN_LANGUAGE_VALUES.map((language) => language.toLowerCase()));

// "Traditional Chinese" is a written language, so it does not count as spoken.
export function hasChineseSpokenLanguage(languages: readonly string[]): boolean {
  return languages.some((language) => chineseSpokenLanguages.has(language.trim().toLowerCase()));
}

// The languages a page may show for a listing (issue #594). Imports recorded
// English for most listings by default, so English alone tells a reader
// nothing, and on a Chinese guide "Language: English" reads as "nobody here
// speaks Chinese", which we do not know. When English is the only recorded
// language, show no language at all; any other set shows as stored.
// Structured data does not use this: it keeps every spoken language on record.
export function listingLanguagesToShow(languages: readonly string[]): string[] {
  const recorded = languages.map((language) => language.trim()).filter(Boolean);

  return recorded.every((language) => language.toLowerCase() === 'english') ? [] : recorded;
}

// A general Chinese tag can also come from a Chinese-language advertisement
// (#534). Keep it searchable without promising staff speak a particular language.
export function namedChineseLanguages(languages: readonly string[]): string[] {
  return listingLanguagesToShow(languages).filter((item) =>
    item.toLowerCase() !== 'chinese' && hasChineseSpokenLanguage([item]));
}

export function directoryLanguageNote(languages: readonly string[], locale: Locale, detail = false) {
  if (!hasChineseSpokenLanguage(languages)) return;
  const names = namedChineseLanguages(languages);
  const english = languages.some((item) => item.trim().toLowerCase() === 'english');
  if (!names.length) {
    if (locale === 'zh') return '中文資訊 · 請先確認服務語言';
    return english
      ? 'Bilingual listing · Confirm your preferred language'
      : 'Chinese listing · Confirm your preferred language';
  }
  const label = formatLanguageList(names, locale);
  if (!english) return label;
  const prefix = locale === 'zh' ? '雙語服務' : detail ? 'Bilingual support' : 'Bilingual';
  return `${prefix} · ${label}`;
}

// The broad filter includes Chinese information and service. Specific
// language filters require that exact named language.
export function matchesLanguageFilter(languages: readonly string[], filter: string): boolean {
  if (filter === 'Chinese') {
    return hasChineseSpokenLanguage(languages);
  }

  return languages.includes(filter);
}
