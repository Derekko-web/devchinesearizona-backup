import {
  ArrowUpRight, BookOpen, CakeSlice, Coffee, CookingPot, CupSoda, Flower2, Globe2,
  Landmark, Navigation, Phone, ShoppingBag, Soup, Stethoscope, Utensils,
} from 'lucide-react';
import { useId } from 'react';

import { CategoryIcon } from '@/components/CategoryIcon';
import { TrustBadges } from '@/components/TrustBadges';
import { TrackedLink } from '@/components/TrackedLink';
import { needsAddressConfirmation } from '@/lib/business-directory-overrides';
import { getBusinessDirectionsUrl, getBusinessMenuUrl } from '@/lib/business-display';
import { getBusinessCategories } from '@/lib/content';
import { getDirectoryAiReplacementCardObjectPosition, isIllustrationImageUrl } from '@/lib/directory-ai-replacements';
import { isMostPopularDirectoryBusiness } from '@/lib/directory-highlights';
import { descriptiveImageAlt, localeLangAttribute, t } from '@/lib/i18n';
import { directoryLanguageNote, getListingTrustLevel } from '@/lib/listing-trust';
import { getLocalizedCityName } from '@/lib/metro-categories';
import { phoneHref } from '@/lib/phone';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile } from '@/lib/site-config';
import type { Business, BusinessCategory, Locale } from '@/lib/types';
import styles from './BusinessCard.module.css';

type BusinessCardProps = {
  business: Business;
  locale: Locale;
  category?: BusinessCategory;
  // The business's own photo, when the caller resolved one. An AI illustration
  // or a stock picture is never shown on a business card (#603).
  imageUrlOverride?: string | null;
  imageAltOverride?: string;
  enableSponsoredClickTracking?: boolean;
  localizedShortDescription?: string;
  // City name in this locale (錢德勒 on Chinese pages); defaults to the Arizona names.
  cityLabel?: string;
  stateLabel?: string;
  // Kept for existing callers; the compact card shows the city, not the
  // address or service highlights, and never shows an illustration.
  hideIllustration?: boolean;
  localizedLocationLabel?: string;
  localizedServiceHighlights?: string[];
};

// Use a category mark when a business has no public photo. A named specialty
// can refine the dining icon without implying services the listing never states.
function listingIcon(business: Business) {
  const name = business.name.en;
  switch (business.categorySlug) {
    case 'medical': return <Stethoscope className="h-5 w-5" />;
    case 'beauty-wellness': return <Flower2 className="h-5 w-5" />;
    case 'faith-community': return <Landmark className="h-5 w-5" />;
    case 'shopping': return <ShoppingBag className="h-5 w-5" />;
    case 'dining':
      if (/\b(?:bakery|cakes?|pastry|pastries)\b/i.test(name)) return <CakeSlice className="h-5 w-5" />;
      if (/\b(?:boba|tea|milk tea|bubble tea)\b/i.test(name)) return <CupSoda className="h-5 w-5" />;
      if (/\b(?:noodles?|ramen)\b/i.test(name)) return <Soup className="h-5 w-5" />;
      if (/\b(?:hot ?pot)\b/i.test(name)) return <CookingPot className="h-5 w-5" />;
      if (/\b(?:cafe|coffee)\b/i.test(name)) return <Coffee className="h-5 w-5" />;
      return <Utensils className="h-5 w-5" />;
    default: return null;
  }
}

// One compact card for every list of businesses (#603): the directory, category
// pages and "other choices" on a listing page. The business's own photo shows
// as a small square; without one, a category icon sits beside the name instead
// of a tall picture block. The whole card opens the listing.
export function BusinessCard({
  business,
  locale,
  category: providedCategory,
  imageUrlOverride,
  imageAltOverride,
  enableSponsoredClickTracking = false,
  localizedShortDescription,
  cityLabel,
  stateLabel = 'Arizona',
}: BusinessCardProps) {
  const headingId = useId();
  const arizona = stateLabel === 'AZ' || stateLabel === 'Arizona';
  const category = providedCategory ?? getBusinessCategories().find((item) => item.slug === business.categorySlug);
  const detailHref = withLocale(locale, `/business/${business.slug}`);
  // Some Arizona records already contain both names in their Chinese
  // field. Split that exact pair so each language is only printed once.
  const names = business.name;
  const prefix = `${names.en} / `;
  const chineseName = arizona && names.zh?.startsWith(prefix)
    ? names.zh.slice(prefix.length).trim() || names.zh
    : names.zh;
  const name = t({ en: names.en, zh: chineseName }, locale);
  // On Chinese pages the Chinese name leads and the English name follows, and
  // the other way round on English pages; one line when both are the same.
  const otherName = (locale === 'zh' ? names.en : chineseName)?.trim();
  const showOtherName = Boolean(otherName) && otherName !== name.trim();
  const candidatePhoto = imageUrlOverride === undefined ? business.heroImage : imageUrlOverride;
  const photo = candidatePhoto && !isIllustrationImageUrl(candidatePhoto) ? candidatePhoto : undefined;
  const photoObjectPosition = getDirectoryAiReplacementCardObjectPosition(business.slug);
  const description = (localizedShortDescription ?? t(business.shortDescription, locale)).trim();
  const categoryName = category ? t(category.name, locale) : undefined;
  const placeLine = [categoryName, cityLabel ?? getLocalizedCityName(business.city, defaultSiteProfile, locale)]
    .filter(Boolean)
    .join(' · ');
  const phoneLink = phoneHref(business.phone);
  const directionsHref = getBusinessDirectionsUrl(business, stateLabel);
  const menuHref = getBusinessMenuUrl(business);
  const websiteHref = business.website && business.website !== menuHref ? business.website : undefined;
  const languageNote = directoryLanguageNote(business.languages, locale);
  const badges = {
    mostPopular: isMostPopularDirectoryBusiness(business),
    // English alone is not a language worth a badge (#594).
    bilingual: Boolean(languageNote),
    sponsored: business.sponsored,
    // Only the owner-verified badge: "Listed from public sources" sits on almost
    // every card, so it says nothing there; the listing page keeps that note.
    trustLevel: getListingTrustLevel(business) === 'owner_verified' ? ('owner_verified' as const) : undefined,
    status: business.status,
  };
  const hasBadges =
    badges.mostPopular ||
    badges.bilingual ||
    badges.sponsored ||
    Boolean(badges.trustLevel) ||
    Boolean(badges.status && badges.status !== 'live');
  const actionClassName =
    'relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-[12px] border border-[#dfd0c0] bg-white px-3 py-1.5 text-sm font-semibold text-[#5f4c40] transition-colors hover:border-brand-200 hover:text-brand-700';

  return (
    <article data-category={business.categorySlug} data-contact-business={business.slug} className={`${styles.card} group relative flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere] rounded-[18px] border border-[#e3d3c2] bg-[#fffdfa] p-4 shadow-[0_20px_48px_-44px_rgba(74,49,27,0.54)] transition-colors hover:border-brand-200`}>
      <div className="flex items-start gap-3">
        {photo ? (
          <div data-card-photo="" className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[14px] bg-[#eadccb] sm:h-20 sm:w-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt={imageAltOverride ?? descriptiveImageAlt(name, 'business', locale)}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              style={photoObjectPosition ? { objectPosition: photoObjectPosition } : undefined}
            />
          </div>
        ) : (
          <span
            aria-hidden="true"
            data-testid="business-card-icon"
            className={`${styles.icon} flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f2e6d9] text-brand-700`}
          >
            {(arizona ? listingIcon(business) : null) ?? (
              <CategoryIcon icon={category?.icon ?? 'briefcase'} className="h-5 w-5" />
            )}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="text-[1.05rem] font-semibold leading-snug tracking-tight text-[#261b15]">
            <TrackedLink
              href={detailHref}
              eventType="directory_click"
              // The link covers the whole card; the action buttons sit above it.
              className="after:absolute after:inset-0 after:rounded-[18px] after:content-[''] group-hover:text-brand-700 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-300"
              data-directory-ad-click={enableSponsoredClickTracking ? 'true' : undefined}
            >
              {name}
            </TrackedLink>
          </h3>
          {showOtherName ? (
            <p lang={localeLangAttribute(locale === 'zh' ? 'en' : 'zh')} className={`${styles.translation} truncate text-sm text-[#7b685c]`}>
              {otherName}
            </p>
          ) : null}
          {placeLine ? <p className={`${styles.place} mt-0.5 text-[13px] text-[#786153]`}>{placeLine}</p> : null}
        </div>
        <ArrowUpRight size={18} strokeWidth={1.65} aria-hidden="true" className={`${styles.arrow} hidden shrink-0`} />
      </div>

      {hasBadges ? (
        <TrustBadges
          locale={locale}
          mostPopular={badges.mostPopular}
          bilingual={badges.bilingual}
          languageNote={languageNote}
          sponsored={badges.sponsored}
          trustLevel={badges.trustLevel}
          status={badges.status}
        />
      ) : null}

      {needsAddressConfirmation(business.slug) ? (
        <p className="text-sm font-medium leading-6 text-[#884416]">
          {locale === 'zh' ? '不同來源的門牌號碼不一致，出發前請先致電確認。' : 'Sources disagree on the street number. Call before visiting.'}
        </p>
      ) : description ? <p data-summary="" className="line-clamp-2 text-sm leading-6 text-[#625044]">{description}</p> : null}

      {phoneLink || directionsHref || menuHref || websiteHref ? (
        <div className="flex flex-wrap gap-2" data-listing-actions>
          {phoneLink ? (
            <a href={phoneLink} data-contact-action="call" aria-describedby={headingId} className={actionClassName}>
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'zh' ? '致電' : 'Call'}
            </a>
          ) : null}
          {directionsHref ? (
            <a href={directionsHref} data-contact-action="directions" aria-describedby={headingId} target="_blank" rel="noreferrer" className={actionClassName}>
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'zh' ? '路線' : 'Directions'}
            </a>
          ) : null}
          {menuHref ? (
            <a href={menuHref} aria-describedby={headingId} target="_blank" rel="noreferrer" className={actionClassName}>
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'zh' ? '菜單' : 'Menu'}
            </a>
          ) : null}
          {websiteHref ? (
            <a href={websiteHref} data-contact-action="website" aria-describedby={headingId} target="_blank" rel="noreferrer" className={actionClassName}>
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === 'zh' ? '網站' : 'Website'}
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
