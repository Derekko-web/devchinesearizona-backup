import { needsAddressConfirmation } from '@/lib/business-directory-overrides';
import {
  ArrowDown,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Flag,
  Globe2,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Route,
  ShieldCheck,
  Star,
  Store,
  Utensils,
} from 'lucide-react';
import Link from 'next/link';

import { BusinessImage } from '@/components/BusinessImage';
import { BusinessCard } from '@/components/BusinessCard';
import { BusinessInquiryForm } from '@/components/forms/BusinessInquiryForm';
import { BusinessCorrectionForm } from '@/components/forms/BusinessCorrectionForm';
import { ReportIssueForm } from '@/components/forms/ReportIssueForm';
import {
  getBusinessDirectionsUrl,
  getBusinessHoursPreview,
  getBusinessHoursTodayLabel,
  getBusinessMenuUrl,
  getBusinessServiceHighlights,
} from '@/lib/business-display';
import { resolveCitySiteBusinessImages } from '@/lib/city-site-business-images';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { advertisePath } from '@/lib/advertise';
import { getBusinessReviews, getProfileBySlug } from '@/lib/content';
import {
  getBusinessHoursToday,
  getDirectoryBusinesses,
  getDirectoryBusinessBySlug,
  getDirectoryCategories,
  hasGeneratedDirectoryCopy,
  selectSimilarBusinesses,
} from '@/lib/directory';
import { isIllustrationImageUrl } from '@/lib/directory-ai-replacements';
import { businessLeadsEnabled, isInquiryCategory } from '@/lib/business-leads';
import { listingPagePhotoLimit, selectRealBusinessPhotos } from '@/lib/business-photos';
import { getBusinessSchemaType } from '@/lib/business-seo';
import {
  acceptedPaymentNames,
  chineseMaterialsLabel,
  hasBilingualServiceDetails,
  isSpokenLanguage,
  paymentLabels,
} from '@/lib/business-bilingual';
import { isMostPopularDirectoryBusiness } from '@/lib/directory-highlights';
import { cityCategoryPath, getLocalizedCityName, getMetroCategoryTitle, metroCategoryPath } from '@/lib/metro-categories';
import {
  businessHoursLabel,
  businessHoursValue,
  descriptiveImageAlt,
  formatLanguageList,
  t,
} from '@/lib/i18n';
import {
  getListingTrustLevel,
  directoryLanguageNote,
  namedChineseLanguages,
  listingLanguagesToShow,
  listingTrustExplanation,
  listingTrustLabel,
} from '@/lib/listing-trust';
import { phoneHref } from '@/lib/phone';
import { absoluteUrl, resolveAbsoluteAssetUrl } from '@/lib/seo';
import { JsonLd } from '@/lib/schema';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Business, Locale } from '@/lib/types';
import styles from './business-detail-page.module.css';

function formatCityStateLabel(city: string, site: SiteProfile): string {
  return site.stateCode ? `${city}, ${site.stateCode}` : city;
}

function formatCityRegionLabel(city: string, site: SiteProfile): string {
  const region = site.stateCode || site.stateRegion;
  return region ? `${city.toUpperCase()}, ${region.toUpperCase()}` : city.toUpperCase();
}

// A listing can be claimed while no owner is connected to it. Editors verify
// most listings before anyone claims them, so "editor verified" still means
// "unclaimed". City sites read static files and can't connect an owner, so
// there only unverified listings offer the claim flow, as before (#448).
export function canClaimBusiness(
  business: Pick<Business, 'ownerProfileSlug' | 'verificationState'>,
  site: Pick<SiteProfile, 'key'>
): boolean {
  if (business.ownerProfileSlug || business.verificationState === 'claimed') {
    return false;
  }

  return site.key === defaultSiteProfile.key || business.verificationState === 'unverified';
}

// "phone number, hours and description" in the page's language.
function joinDetails(items: string[], locale: Locale): string {
  if (items.length <= 1) {
    return items.join('');
  }

  const rest = items.slice(0, -1);
  const last = items[items.length - 1];
  return locale === 'zh' ? `${rest.join('、')}和${last}` : `${rest.join(', ')} and ${last}`;
}

// A list of days can include gaps. Only abbreviate it to a range if every
// intervening day is present, including ranges that cross the weekend.
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function scheduleLabel(label: string, locale: Locale) {
  const days = label.split(',').map((day) => day.trim());
  const start = weekdays.indexOf(days[0]);
  if (start === -1 || days.length < 2 || days.length > 7 ||
    !days.every((day, i) => day === weekdays[(start + i) % 7])) {
    return businessHoursLabel(label, locale);
  }
  if (days.length === 7) return locale === 'zh' ? '每天' : 'Daily';
  const first = businessHoursLabel(days[0].slice(0, 3), locale);
  const last = businessHoursLabel(days[days.length - 1].slice(0, 3), locale);
  return [first, last].join(locale === 'zh' ? '至' : '–');
}

// A single published row may contain lunch, dinner and an overnight window.
// Keep each range intact and leave free-form notes (including commas) alone.
function scheduleWindows(value: string, locale: Locale): string[] {
  const ranges = value.trim().split(/\s*[,;]\s*/);
  const timeRange = /^(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)\s*-\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)$/i;
  if (!ranges.every((range) => timeRange.test(range))) return [businessHoursValue(value, locale)];

  return ranges.map((range) => {
    const [start, end] = businessHoursValue(range, locale).split(/\s*-\s*/);
    if (start === end) return locale === 'zh' ? '24 小時營業' : 'Open 24 hours';
    return [start, end].join(' – ');
  });
}

export async function BusinessDetailPageView({
  locale,
  slug,
  site = defaultSiteProfile,
}: {
  locale: Locale;
  slug: string;
  site?: SiteProfile;
}) {
  if (!hasLiveDirectoryData(site)) {
    return null;
  }

  const business = await getDirectoryBusinessBySlug(slug, { site });
  if (!business) {
    return null;
  }

  const [categories, sameCategoryBusinesses] = await Promise.all([
    getDirectoryCategories(site),
    getDirectoryBusinesses(
      {
        category: business.categorySlug,
        sort: 'featured',
      },
      {
        excludeSlug: business.slug,
        locale,
        site,
      }
    ),
  ]);
  const relatedCategoryBusinesses = selectSimilarBusinesses(business, sameCategoryBusinesses);
  const relatedAllInSameCity =
    relatedCategoryBusinesses.length > 0 && relatedCategoryBusinesses.every((item) => item.city === business.city);
  const category = categories.find((item) => item.slug === business.categorySlug);
  const owner = business.ownerProfileSlug ? getProfileBySlug(business.ownerProfileSlug) : undefined;
  const businessReviews = getBusinessReviews(slug);
  // Plaza imports carry an English paragraph saying they were generated; the page
  // shows one honest line in its language instead, and structured data omits it.
  const hasGeneratedCopy = hasGeneratedDirectoryCopy(business);
  const imageSet = [business.heroImage, ...business.gallery]
    .filter((value) => !isIllustrationImageUrl(value))
    .map((value) => resolveAbsoluteAssetUrl(value, site))
    .filter((value): value is string => Boolean(value));
  const claimHref = withLocale(
    locale,
    `/add-business?businessSlug=${encodeURIComponent(business.slug)}&businessName=${encodeURIComponent(business.name.en)}`
  );
  const menuHref = getBusinessMenuUrl(business);
  const websiteHref = business.website && business.website !== menuHref ? business.website : undefined;
  const menuOrWebsiteHref = menuHref ?? websiteHref;
  const emailHref = business.email ? `mailto:${business.email}` : undefined;
  const phoneLink = phoneHref(business.phone);
  const isArizona = site.key === defaultSiteProfile.key;
  const addressOnHold = needsAddressConfirmation(business.slug);
  const directionsHref = getBusinessDirectionsUrl(business, site.stateCode || site.stateRegion);
  const areaOnly = isArizona && !directionsHref && !addressOnHold;
  const serviceHighlights = getBusinessServiceHighlights(business, locale);
  const hoursPreview = getBusinessHoursPreview(business.hours, locale);
  // Open or closed right now in Arizona time; the page is built on each visit (#649).
  const today = getBusinessHoursToday(business);
  const hoursToday = getBusinessHoursTodayLabel(today, locale);
  const todayWindows = isArizona && today
    ? today.todayValues.filter((value) => value.trim().toLowerCase() !== 'closed')
      .flatMap((value) => scheduleWindows(value, locale))
    : [];
  // Structured data points at the canonical URL: unprefixed English, /zh for Chinese.
  const canonicalPath = (path: string) => (locale === 'zh' ? withLocale(locale, path) : path);
  const businessDetailUrl = absoluteUrl(canonicalPath(`/business/${business.slug}`), site);
  const localBusinessJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': getBusinessSchemaType(business.categorySlug),
    name: business.name.en,
    alternateName: business.name.zh,
    description: hasGeneratedCopy || addressOnHold ? undefined : t(business.description, locale),
    url: businessDetailUrl,
  };

  if (imageSet.length > 0) {
    localBusinessJsonLd.image = imageSet;
  }
  const spokenLanguages = business.languages.filter(isSpokenLanguage).filter((item) => item !== 'Chinese');
  if (spokenLanguages.length > 0) {
    localBusinessJsonLd.knowsLanguage = spokenLanguages;
  }
  const paymentNames = acceptedPaymentNames(business);
  if (paymentNames.length > 0) {
    localBusinessJsonLd.paymentAccepted = paymentNames.join(', ');
  }
  if (business.phone) {
    localBusinessJsonLd.telephone = business.phone;
  }
  if (business.email) {
    localBusinessJsonLd.email = business.email;
  }
  if (business.address && !areaOnly && !addressOnHold) {
    localBusinessJsonLd.address = {
      '@type': 'PostalAddress',
      streetAddress: business.address,
      addressLocality: business.city,
      addressRegion: site.stateCode || undefined,
      addressCountry: 'US',
    };
  } else if (business.serviceAreaText && !addressOnHold) {
    localBusinessJsonLd.areaServed = business.serviceAreaText;
  }
  // Arizona map points are for relative order, not confirmed entrances.
  if (!isArizona && !addressOnHold && business.coordinates) {
    localBusinessJsonLd.geo = {
      '@type': 'GeoCoordinates',
      latitude: business.coordinates.lat,
      longitude: business.coordinates.lng,
    };
  }
  // No aggregateRating: we show ratings only from reviews collected on this site,
  // and there are none yet (issue #457).

  const displayName = t(business.name, locale);
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: locale === 'zh' ? '首頁' : 'Home', path: '/' },
      { name: locale === 'zh' ? '華人商家' : 'Chinese Businesses', path: '/business' },
      ...(category ? [{ name: t(category.name, locale), path: metroCategoryPath(category.slug) }] : []),
      { name: displayName, path: `/business/${business.slug}` },
    ].map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(canonicalPath(item.path), site),
    })),
  };
  // The name in the other language, only when it differs from the one shown (#555).
  const otherLanguageName = locale === 'zh' ? business.name.en : business.name.zh;
  const alternateName =
    otherLanguageName && otherLanguageName.trim() !== displayName.trim() ? otherLanguageName : undefined;
  const categoryLabel = category ? t(category.name, locale) : locale === 'zh' ? '本地商家' : 'Local business';
  const cityStateLabel = formatCityStateLabel(business.city, site);
  const cityName = getLocalizedCityName(business.city, site, locale);
  const addressLabel = areaOnly
    ? business.serviceAreaText?.trim() || cityStateLabel
    : business.address ?? business.serviceAreaText ?? cityStateLabel;
  const cityRegionLabel = formatCityRegionLabel(business.city, site);
  const verificationBrandLabel =
    site.key === defaultSiteProfile.key ? 'ChineseArizona' : site.brandName;
  const verificationBrandLabelZh =
    site.key === defaultSiteProfile.key ? 'ChineseArizona' : site.brandNameZh;
  const trustLevel = getListingTrustLevel(business);
  const trustLabel = t(listingTrustLabel(trustLevel), locale);
  const trustExplanation = t(listingTrustExplanation(trustLevel), locale);
  const languageNote = directoryLanguageNote(business.languages, locale, true);
  // Rows we have no data for are hidden, not marked "pending" (issue #473).
  const firstHoursLabel = hoursPreview.items[0];
  // Keep a separate website when the menu has its own URL. The primary
  // contact links are already beside the name on the Arizona page.
  const contactWebsite = isArizona ? (menuHref ? websiteHref : undefined) : websiteHref ?? business.website;
  const contactWebsiteLabel = contactWebsite?.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const hasContactDetails = Boolean(phoneLink || business.email || (isArizona ? menuOrWebsiteHref : contactWebsite));
  const showContactPanel = isArizona ? Boolean(business.email || contactWebsite) : hasContactDetails;
  const descriptionText = hasGeneratedCopy ? '' : t(business.description, locale);
  const hasDescription = descriptionText.trim().length > 0;
  // A thin listing (no description, contact details or hours) leads with what
  // we know: the address, map and directions (#598).
  const leadWithLocation = !hasDescription && !hasContactDetails && business.hours.length === 0;
  // Without a description, one short line names what is not in yet (#598).
  const missingDetails = [
    ...(business.phone ? [] : [locale === 'zh' ? '電話' : 'phone number']),
    ...(business.hours.length > 0 ? [] : [locale === 'zh' ? '營業時間' : 'hours']),
    locale === 'zh' ? '介紹' : 'description',
  ];
  const missingDetailsNote =
    locale === 'zh'
      ? `${joinDetails(missingDetails, locale)}尚未收錄。`
      : `The ${joinDetails(missingDetails, locale)} ${missingDetails.length > 1 ? 'are' : 'is'} not in yet.`;
  const resolvedImages = resolveCitySiteBusinessImages(business, site, {
    category,
    locale,
    minimumGalleryImages: 4,
  });
  const businessImageCandidates = [resolvedImages.heroImage, ...resolvedImages.gallery].filter(
    (value): value is string => Boolean(value)
  );
  // An Enhanced listing (paid plan, #408) shows every photo instead of the first 4.
  const realPhotos = selectRealBusinessPhotos(businessImageCandidates, listingPagePhotoLimit(business.paidPlans));
  // Only real photos: no AI illustration stands in for the business (#473).
  const heroPhoto = realPhotos[0];
  // Not the hero photo a second time, and no gallery of only that photo (#598).
  const aboutImageCandidate = selectRealBusinessPhotos([...resolvedImages.gallery, resolvedImages.heroImage], 1)[0];
  const aboutImage = !isArizona && aboutImageCandidate !== heroPhoto ? aboutImageCandidate : undefined;
  const showPhotoGallery = realPhotos.length > 1;
  const primaryActionLabel = locale === 'zh' ? '撥打電話' : 'Call';
  // No language line when English is all we recorded (#594).
  const shownLanguages = listingLanguagesToShow(business.languages);
  const languageSummary = shownLanguages.length > 0 && (!languageNote || namedChineseLanguages(shownLanguages).length)
    ? formatLanguageList(shownLanguages.filter((item) => item !== 'Chinese'), locale) : undefined;
  const popularityBadge = isMostPopularDirectoryBusiness(business);
  const readOnly = isArizona && isReadOnlyDirectory();
  const intakeOnly = isArizona && isPublicIntakeOnly();
  const leadsEnabled = !readOnly && businessLeadsEnabled(site);
  const showInquiryForm = leadsEnabled && isInquiryCategory(business.categorySlug);
  const showClaimPrompt = !readOnly && !intakeOnly && (!isArizona || business.status === 'live') && canClaimBusiness(business, site);
  const pageSections = [
    { id: '#overview', en: 'Overview', zh: '概覽' },
    ...(businessReviews.length > 0 ? [{ id: '#reviews', en: 'Reviews', zh: '評價' }] : []),
    ...(showPhotoGallery ? [{ id: '#photos', en: 'Photos', zh: '照片' }] : []),
  ];
  // Some restaurants publish lunch, dinner and late-night hours on separate
  // rows for the same days. Keep all windows together under a single label.
  const hoursByLabel = new Map<string, string[]>();
  if (isArizona) {
    for (const { label, value } of business.hours) {
      const times = hoursByLabel.get(label) ?? [];
      times.push(...scheduleWindows(value, locale));
      hoursByLabel.set(label, times);
    }
  }
  const hasActionRow = showInquiryForm || (!leadWithLocation && (!isArizona || Boolean(phoneLink || directionsHref || menuOrWebsiteHref)));
  const showStreet = !leadWithLocation && !addressOnHold && !areaOnly;
  const hasFacts = showStreet || Boolean(hoursToday || firstHoursLabel || languageNote || languageSummary || business.priceRange);
  const hasTopStrip = showClaimPrompt || (!isArizona && (hasActionRow || hasFacts));
  const summary = hasGeneratedCopy ? '' : t(business.shortDescription, locale).trim();
  const contentWidth = isArizona ? `az-wrap ${styles.container}` : 'mx-auto max-w-[96rem] px-4 sm:px-6 lg:px-8';
  const panel = isArizona ? styles.panel : 'rounded-lg border border-[#dfd4c8] bg-[#fbf7f0] p-5 shadow-[0_18px_45px_rgba(84,58,32,0.08)]';
  const renderLocationCard = () => addressOnHold ? null : areaOnly ? (
    <section data-testid="listing-area" className={styles.panel}>
      <h2 className="text-lg font-semibold text-[#2c2722]">
        <MapPin aria-hidden="true" />
        {business.serviceAreaText?.trim()
          ? (locale === 'zh' ? '服務範圍' : 'Service area')
          : (locale === 'zh' ? '所在城市' : 'City')}
      </h2>
      <p className="mt-1 text-[#2c2722]">{addressLabel}</p>
      <p className="mt-2 text-sm leading-6 text-[#5f554c]">
        {locale === 'zh'
          ? '此處未列出可到訪的地址。前往前請先向商家確認地點。'
          : 'No street address is listed for visits. Confirm the location with the business before traveling.'}
      </p>
    </section>
  ) : (
    <section
      data-testid="listing-location"
      className={isArizona ? styles.panel : 'overflow-hidden rounded-lg border border-[#dfd4c8] bg-[#fbf7f0] shadow-[0_18px_45px_rgba(84,58,32,0.08)]'}
    >
      {isArizona ? (
        <h2 className="text-lg font-semibold"><MapPin aria-hidden="true" />{locale === 'zh' ? '地址' : 'Location'}</h2>
      ) : (
        <div className="relative h-48 overflow-hidden bg-[#e8efe5]">
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(92,111,91,0.14)_1px,transparent_1px),linear-gradient(0deg,rgba(92,111,91,0.14)_1px,transparent_1px)] bg-[size:46px_46px]" />
          <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 bg-[#d9cdbb]/70" />
          <div className="absolute left-1/2 top-0 h-full w-5 -translate-x-1/2 bg-[#d9cdbb]/70" />
          <div className="absolute left-[52%] top-[38%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#bd2730]/15">
            <MapPin className="h-9 w-9 fill-[#bd2730] text-[#bd2730]" aria-hidden="true" />
          </div>
          <span className="absolute left-4 top-4 rounded-md bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#5f554c]">
            {business.city}
          </span>
        </div>
      )}
      <div className={isArizona ? styles.location : 'p-5'}>
        <div className="flex items-start gap-3">
          {!isArizona ? <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#5f554c]" aria-hidden="true" /> : null}
          <div>
            <p className="font-semibold text-[#2c2722]">{addressLabel}</p>
            {!isArizona ? <p className="text-sm text-[#766b61]">{business.region}</p> : null}
          </div>
        </div>
        {directionsHref && (!isArizona || leadWithLocation) ? (
          <a
            href={directionsHref}
            target="_blank"
            rel="noreferrer"
            data-contact-action="directions"
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-[#bd2730] bg-white text-sm font-semibold text-[#bd2730] transition hover:bg-[#bd2730] hover:text-white"
          >
            <Route className="h-4 w-4" aria-hidden="true" />
            {locale === 'zh' ? '查看路線' : 'Directions'}
          </a>
        ) : null}
      </div>
    </section>
  );
  // Keep direct actions next to the name even when the profile has a photo.
  const renderContactActions = () => (
    <>
      {business.phone && phoneLink ? (
        <a
          href={phoneLink}
          data-contact-action="call"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#bd2730] px-5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(189,39,48,0.24)] transition hover:bg-[#a91f27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/35"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          {primaryActionLabel}
          <span className="text-white">{business.phone}</span>
        </a>
      ) : null}

      {directionsHref ? (
        <a
          href={directionsHref}
          target="_blank"
          rel="noreferrer"
          data-contact-action="directions"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#d7cabe] bg-white px-4 text-sm font-semibold text-[#3d342e] transition hover:border-[#bd2730] hover:text-[#bd2730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/25"
        >
          <Route className="h-4 w-4" aria-hidden="true" />
          {locale === 'zh' ? '查看路線' : 'Directions'}
        </a>
      ) : null}

      {menuOrWebsiteHref ? (
        <a
          href={menuOrWebsiteHref}
          title={isArizona ? menuOrWebsiteHref : undefined}
          target="_blank"
          rel="noreferrer"
          data-contact-action={menuHref ? undefined : 'website'}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#d7cabe] bg-white px-4 text-sm font-semibold text-[#3d342e] transition hover:border-[#bd2730] hover:text-[#bd2730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/25"
        >
          {isArizona && !menuHref
            ? <Globe2 className="h-4 w-4" aria-hidden="true" />
            : <Utensils className="h-4 w-4" aria-hidden="true" />}
          {menuHref ? (locale === 'zh' ? '菜單／下單' : 'Menu / order') : locale === 'zh' ? '官方網站' : 'Website'}
        </a>
      ) : null}
    </>
  );

  const actionRow = (
    <div className={isArizona ? styles.actions : `${showInquiryForm ? 'flex' : 'hidden lg:flex'} flex-wrap gap-3`}>
      {leadWithLocation ? null : (
        <>
          {isArizona ? (
            <div data-testid="hero-contact-actions" className="contents lg:hidden">
              {renderContactActions()}
            </div>
          ) : null}
          <div data-testid="row-contact-actions" className="hidden lg:contents">
            {renderContactActions()}
          </div>
        </>
      )}

      {showInquiryForm ? (
        <a
          href="#inquiry"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#bd2730] bg-white px-4 text-sm font-semibold text-[#bd2730] transition hover:bg-[#bd2730] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/25"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          {intakeOnly
            ? (locale === 'zh' ? '詢問商家資料' : 'Ask about this listing')
            : business.categorySlug === 'medical'
              ? (locale === 'zh' ? '詢問診所資訊' : 'Ask about this practice')
              : (locale === 'zh' ? '詢價' : 'Request a quote')}
        </a>
      ) : null}
    </div>
  );

  const facts = !isArizona ? (
    <div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
      {/* A thin listing shows its address in the location card right below. */}
      {!showStreet ? null : (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-[#e2d8cb] bg-[#f7f1e8] px-4">
          <MapPin className="h-5 w-5 text-[#bd2730]" aria-hidden="true" />
          <span className="line-clamp-2">{addressLabel}</span>
        </div>
      )}
      {hoursToday || firstHoursLabel ? (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-[#e2d8cb] bg-[#f7f1e8] px-4 py-2">
          <Clock3 className="h-5 w-5 shrink-0 text-[#4d744b]" aria-hidden="true" />
          <div>
            {hoursToday ? (
              <span data-testid="hours-today" data-hours-state={hoursToday.state}>
                <span
                  className={`font-semibold ${hoursToday.state === 'open' ? 'text-[#3f6b3d]' : 'text-[#a3272f]'}`}
                >
                  {hoursToday.status}
                </span>
                {hoursToday.detail ? ` · ${hoursToday.detail}` : null}
              </span>
            ) : (
              <span className="line-clamp-2">{firstHoursLabel}</span>
            )}
          </div>
        </div>
      ) : null}
      {languageNote || languageSummary ? (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-[#e2d8cb] bg-[#f7f1e8] px-4">
          <MessageCircle className="h-5 w-5 text-[#8b5b19]" aria-hidden="true" />
          <span>{languageNote ?? languageSummary}</span>
        </div>
      ) : null}
      {business.priceRange ? (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-[#e2d8cb] bg-[#f7f1e8] px-4">
          <CircleDollarSign className="h-5 w-5 text-[#5b5047]" aria-hidden="true" />
          <span>{business.priceRange}</span>
        </div>
      ) : null}
    </div>
  ) : null;

  const trustPanel = (
    <section className={isArizona ? styles.trust : 'rounded-lg border border-[#dfd4c8] bg-[#f4efe5] p-5 shadow-[0_18px_45px_rgba(84,58,32,0.08)]'}>
      <div className="flex gap-3">
        {trustLevel === 'owner_verified' ? (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#4d744b] text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#e6ddd1] text-[#6d6258]">
            <Store className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
        <div>
          <h2 className="font-semibold text-[#2c2722]">{trustLabel}</h2>
          <p className="mt-1 text-sm leading-6 text-[#6d6258]">{trustExplanation}</p>
          {readOnly ? (
            <p className="mt-3 text-xs text-[#6d6258]">
              {locale === 'zh' ? '目前暫停受理異動和認領，請直接向商家確認資料。' : 'Reports and claims are paused. Check details directly with the business.'}
            </p>
          ) : intakeOnly ? (
            <p className="mt-3 text-xs font-semibold text-[#6d6258]">
              <a href="#report">{locale === 'zh' ? '發現錯誤？回報資料異動，供編輯審核。' : 'Send a correction for review'}</a>
            </p>
          ) : (
            <p className="mt-3 text-xs font-semibold text-[#6d6258]">
              {locale === 'zh'
                ? `發現錯誤？請在本頁回報，${verificationBrandLabelZh} 會核對後更新。`
                : `Spotted a mistake? Report it on this page and ${verificationBrandLabel} will check and update it.`}
            </p>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div data-contact-business={business.slug} className={isArizona ? styles.page : 'bg-[#f7f1e8] text-[#2c2722]'}>
      <JsonLd data={localBusinessJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <section className={isArizona ? styles.masthead : 'relative overflow-hidden border-b border-[#ded5c9] bg-[#f7f1e8]'}>
        {!isArizona ? <div className="absolute right-0 top-20 hidden h-72 w-[28rem] rounded-l-[9rem] bg-[#f1bf97] opacity-80 lg:block" /> : null}
        <div className={`${contentWidth} py-6`}>
          <nav className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-[#776d62]" aria-label={locale === 'zh' ? '麵包屑' : 'Breadcrumb'}>
            <Link href={withLocale(locale, '/')} className="transition-colors hover:text-[#b7282e]">
              {locale === 'zh' ? '首頁' : 'Home'}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link href={withLocale(locale, '/business')} className="transition-colors hover:text-[#b7282e]">
              {locale === 'zh' ? '華人商家' : 'Chinese Businesses'}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            {category ? (
              <>
                <Link
                  href={withLocale(locale, metroCategoryPath(category.slug))}
                  className="transition-colors hover:text-[#b7282e]"
                >
                  {categoryLabel}
                </Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : null}
            <span aria-current="page" className="text-[#2c2722]">{displayName}</span>
          </nav>

          {/* The picture panel only holds a real photo; without one the card is text only (#598). */}
          <div
            className={isArizona ? styles.hero : `relative grid overflow-hidden rounded-lg border border-[#dfd4c8] bg-[#fbf7f0] shadow-[0_24px_70px_rgba(85,58,28,0.12)] ${heroPhoto ? 'min-h-[25rem] lg:grid-cols-[0.72fr_1.28fr]' : ''}`}
          >
            <div className={isArizona ? styles.identity : 'relative z-10 flex flex-col justify-center px-6 py-8 sm:px-9 lg:py-10'}>
              <div className={isArizona ? styles.labels : 'mb-4 flex flex-wrap items-center gap-2'}>
                {isArizona ? (
                  <span className={styles.category}>
                    {categoryLabel}
                    <span>{locale === 'zh' ? cityName : cityStateLabel}</span>
                  </span>
                ) : null}
                {trustLevel === 'owner_verified' ? (
                  <span
                    title={trustExplanation}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#4d744b] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {trustLabel}
                  </span>
                ) : !isArizona || trustLevel === 'unverified' ? (
                  <span
                    title={trustExplanation}
                    className="inline-flex items-center rounded-md bg-[#efe7dc] px-2.5 py-1 text-xs font-semibold text-[#6d6258]"
                  >
                    {trustLabel}
                  </span>
                ) : null}
                {business.sponsored ? (
                  <span className="inline-flex items-center rounded-md bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                    {locale === 'zh' ? '贊助刊登' : 'Sponsored listing'}
                  </span>
                ) : null}
                {popularityBadge ? (
                  // Hand-picked by our editors, not a popularity ranking (#393).
                  <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold text-[#8b5b19] ${isArizona ? 'bg-[#f8ead6]' : 'bg-[#d99633]/15'}`}>
                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    {locale === 'zh' ? '精選' : 'Featured'}
                  </span>
                ) : null}
                {!isArizona ? (
                  <span className="rounded-md bg-[#efe7dc] px-2.5 py-1 text-xs font-semibold text-[#5b5047]">
                    {categoryLabel}
                  </span>
                ) : null}
              </div>

              <h1 className="font-serif text-5xl leading-[0.95] text-[#2f2923] sm:text-6xl lg:text-7xl">
                {displayName}
              </h1>
              {addressOnHold ? (
                <p className="mt-3 max-w-xl text-base font-medium leading-6 text-[#884416]">
                  {locale === 'zh' ? '不同來源的門牌號碼不一致，出發前請先致電確認診所入口。' : 'Sources disagree on the street number. Call to confirm the entrance before visiting.'}
                </p>
              ) : null}
              {alternateName ? (
                <p className={isArizona ? styles.alternate : 'mt-3 text-2xl font-semibold text-[#4b4038]'}>
                  {alternateName}
                </p>
              ) : null}

              {!isArizona ? (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-[#5f554c]">
                    <span className="inline-flex items-center gap-1.5 text-lg font-semibold text-[#2f2923]">
                      <Store className="h-5 w-5 text-[#b7282e]" aria-hidden="true" />
                      {cityStateLabel}
                    </span>
                  </div>

                  {leadWithLocation ? null : (
                    <div data-testid="hero-contact-actions" className="mt-5 flex flex-wrap gap-2 lg:hidden">
                      {renderContactActions()}
                    </div>
                  )}
                </>
              ) : null}

              {/* Only the short description up top; the full text lives in the About section below. */}
              {summary && (!isArizona || summary !== descriptionText.trim()) ? (
                <p className={isArizona ? styles.summary : 'mt-5 max-w-xl text-base leading-7 text-[#5f554c]'}>{summary}</p>
              ) : null}

              {isArizona && hasActionRow ? actionRow : null}

              {isArizona && business.hours.length > 0 ? (
                <div className={styles.today}>
                  {hoursToday ? (
                    <div data-testid="hours-today" data-hours-state={hoursToday.state}>
                      <strong>{hoursToday.status}</strong>
                      {todayWindows.length > 0 ? (
                        <span className={styles.windows}>
                          {todayWindows.map((window, index) => (
                            <span key={index}>
                              {index === 0 ? (locale === 'zh' ? '今天 ' : 'Today ') : null}
                              {window}{index < todayWindows.length - 1 ? (locale === 'zh' ? '、' : ', ') : null}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  <a href="#hours">
                    {locale === 'zh' ? '查看完整營業時間' : 'View all hours'}
                    <ArrowDown aria-hidden="true" />
                  </a>
                </div>
              ) : null}

              {/* No stand-in chips: the category is already a badge above (#598). */}
              {!isArizona && serviceHighlights.length > 0 ? (
                <div className="mt-6 flex flex-wrap gap-2">
                  {serviceHighlights.slice(0, 4).map((highlight) => (
                    <span key={highlight} className="rounded-md border border-[#e0d4c7] bg-white/65 px-3 py-1.5 text-xs font-semibold text-[#51483f]">
                      {highlight}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {heroPhoto ? (
              <div data-testid="hero-photo" className={isArizona ? styles.photo : 'relative min-h-[14rem] overflow-hidden bg-[#d8c7b5] lg:min-h-[25rem]'}>
                <BusinessImage
                  imageUrl={heroPhoto}
                  label={descriptiveImageAlt(displayName, 'business', locale)}
                  locale={locale}
                  category={category}
                  priority
                  className="object-cover"
                />
                {!isArizona ? (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-r from-[#2a1e16]/20 via-transparent to-transparent" />
                    <div className="absolute bottom-0 right-0 h-36 w-72 rounded-tl-[7rem] bg-[#f4c29c]/95">
                      <div className="absolute bottom-0 right-0 h-full w-full bg-[radial-gradient(circle_at_65%_70%,rgba(74,52,33,0.36)_0_2px,transparent_3px),linear-gradient(135deg,transparent_0_45%,rgba(128,78,36,0.22)_45%_47%,transparent_47%)] opacity-70" />
                      <div className="absolute bottom-8 right-10 h-16 w-28 rounded-t-full border-t-4 border-[#8b5b33]/45" />
                      <div className="absolute bottom-10 right-28 h-20 w-px bg-[#8b5b33]/45" />
                      <div className="absolute bottom-7 right-7 h-24 w-px bg-[#8b5b33]/55" />
                    </div>
                    <div className="absolute bottom-6 left-6 flex items-center gap-3 rounded-lg border border-white/55 bg-[#fbf7f0]/90 px-4 py-3 shadow-[0_16px_40px_rgba(42,30,22,0.16)] backdrop-blur">
                      <Navigation className="h-5 w-5 text-[#d9972d]" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-[#5c5148]">{cityRegionLabel}</p>
                        <p className="text-sm font-semibold text-[#3b332d]">{locale === 'zh' ? '在地商家檔案' : 'Local business profile'}</p>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* No Save / Share buttons (they did nothing). The claim prompt is one slim strip
          here, the only claim link on the page (#598). */}
      {hasTopStrip ? (
        <section className={isArizona ? styles.claim : 'border-b border-[#e2d8cb] bg-[#fbf7f0]'}>
          <div className={`${contentWidth} py-5`}>
            <div className="flex flex-col gap-4">
              {!isArizona && hasActionRow ? actionRow : null}
              {showClaimPrompt ? (
                // Right under the name and contact actions, so an owner who opens the page
                // from our email sees it without scrolling (#598).
                <div
                  data-testid="claim-listing-prompt"
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#bd2730]/25 bg-[#fff6ef] px-4 py-2"
                >
                  <p className="min-w-0 text-sm font-semibold text-[#2c2722]">
                    {locale === 'zh' ? '這是你的商家嗎？' : 'Is this your business?'}
                  </p>
                  <Link
                    href={claimHref}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-[#bd2730] px-3.5 text-sm font-semibold text-white transition hover:bg-[#a91f27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/35"
                  >
                    {locale === 'zh' ? '免費認領此商家' : 'Claim this listing free'}
                  </Link>
                </div>
              ) : null}

              {!isArizona && hasFacts ? facts : null}
            </div>
          </div>
        </section>
      ) : null}

      <div className={`${contentWidth} py-8`}>
        <div className={isArizona ? styles.layout : 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_28rem]'}>
          <div className="min-w-0">
            {/* Tabs only for sections that exist, and only when there is more than one (#598). */}
            {pageSections.length > 1 ? (
              <div className={isArizona ? styles.sections : 'sticky top-16 z-20 mb-7 flex gap-1 overflow-x-auto border-b border-[#ddd1c4] bg-[#f7f1e8]/95 py-2 backdrop-blur'}>
                {pageSections.map((item, index) => (
                  <a
                    key={item.id}
                    href={item.id}
                    className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
                      index === 0
                        ? 'border-[#bd2730] text-[#bd2730]'
                        : 'border-transparent text-[#6d6258] hover:border-[#bd2730]/35 hover:text-[#bd2730]'
                    }`}
                  >
                    {locale === 'zh' ? item.zh : item.en}
                    <span className="ml-2 text-xs text-[#705e52]">{locale === 'zh' ? item.en : item.zh}</span>
                  </a>
                ))}
              </div>
            ) : null}

            {leadWithLocation ? <div className="mb-6">{renderLocationCard()}</div> : null}

            <section
              id="overview"
              className={`grid gap-6 border-b border-[#e2d8cb] pb-8 last:border-b-0 last:pb-0 ${aboutImage ? 'lg:grid-cols-[minmax(0,1fr)_24rem]' : ''}`}
            >
              <div>
                {hasDescription ? (
                  <>
                    {!isArizona ? (
                      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#bd2730]">
                        <Store className="h-4 w-4" aria-hidden="true" />
                        {locale === 'zh' ? '商家介紹' : 'Business profile'}
                      </div>
                    ) : null}
                    <h2 className="text-3xl font-semibold text-[#2c2722]">
                      {locale === 'zh' ? `關於 ${displayName}` : `About ${displayName}`}
                    </h2>
                    <p className="mt-4 max-w-3xl text-base leading-8 text-[#5f554c]">{descriptionText}</p>
                  </>
                ) : (
                  // One short line instead of an empty About section (#598).
                  <p data-testid="details-not-in-yet" className="max-w-3xl text-base leading-7 text-[#5f554c]">
                    {missingDetailsNote}
                  </p>
                )}
                {isArizona && serviceHighlights.length > 0 ? (
                  <ul className={styles.highlights}>
                    {serviceHighlights.slice(0, 4).map((highlight) => (
                      <li key={highlight}><Check aria-hidden="true" />{highlight}</li>
                    ))}
                  </ul>
                ) : null}
                {/* City and category are at the top already; languages only when there is
                    something to show (#594, #598). */}
                {isArizona && (languageNote || languageSummary || business.priceRange) ? (
                  <div className={styles.services}>
                    {languageNote || languageSummary ? (
                      <p>
                        <MessageCircle aria-hidden="true" />
                        {languageSummary ? (
                          <span>
                            {languageNote && shownLanguages.includes('English') ? (
                              <strong>{locale === 'zh' ? '雙語服務' : 'Bilingual support'}</strong>
                            ) : null}
                            <span>{locale === 'zh' ? '語言：' : 'Languages: '}{languageSummary}</span>
                          </span>
                        ) : languageNote}
                      </p>
                    ) : null}
                    {business.priceRange ? (
                      <p><CircleDollarSign aria-hidden="true" />{business.priceRange}</p>
                    ) : null}
                  </div>
                ) : null}
                {!isArizona && languageSummary ? (
                  <p className="mt-4 text-sm text-[#5f554c]">
                    <span className="font-semibold text-[#2c2722]">{locale === 'zh' ? '語言：' : 'Languages: '}</span>
                    {languageSummary}
                  </p>
                ) : null}
                {hasBilingualServiceDetails(business) ? (
                  <div id="chinese-service" className="mt-4 rounded-lg border border-[#e2d8cb] bg-[#fbf7f0] p-4">
                    <p className="text-xs font-semibold text-[#8b8176]">
                      {locale === 'zh' ? '華語服務' : 'Chinese-language service'}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-[#2c2722]">
                      {business.wechatId ? (
                        <li className="rounded-md border border-[#e2d8cb] bg-white px-3 py-1.5">
                          {locale === 'zh' ? '微信號：' : 'WeChat: '}
                          <span className="font-mono">{business.wechatId}</span>
                        </li>
                      ) : null}
                      {business.acceptsWeChatPay ? (
                        <li className="rounded-md border border-[#e2d8cb] bg-white px-3 py-1.5">
                          {locale === 'zh' ? `接受${paymentLabels['wechat-pay'].zh}` : `Accepts ${paymentLabels['wechat-pay'].en}`}
                        </li>
                      ) : null}
                      {business.acceptsAlipay ? (
                        <li className="rounded-md border border-[#e2d8cb] bg-white px-3 py-1.5">
                          {locale === 'zh' ? `接受${paymentLabels.alipay.zh}` : `Accepts ${paymentLabels.alipay.en}`}
                        </li>
                      ) : null}
                      {business.chineseMenuOrForms ? (
                        <li className="rounded-md border border-[#e2d8cb] bg-white px-3 py-1.5">
                          {chineseMaterialsLabel(business.categorySlug, locale)}
                        </li>
                      ) : null}
                    </ul>
                  </div>
                ) : null}
              </div>

              {aboutImage ? (
                <div className="relative min-h-60 overflow-hidden rounded-lg border border-[#dfd4c8] bg-[#eadfce]">
                  <BusinessImage
                    imageUrl={aboutImage}
                    label={descriptiveImageAlt(displayName, 'business', locale)}
                    locale={locale}
                    category={category}
                    className="object-cover"
                  />
                </div>
              ) : null}
            </section>

            {/* Reviews collected on this site only, and no section until there are some (#457, #598). */}
            {businessReviews.length > 0 ? (
              <section id="reviews" className="border-b border-[#e2d8cb] py-8 last:border-b-0 last:pb-0">
                <h2 className="mb-4 text-sm font-semibold text-[#8b8176]">{locale === 'zh' ? '顧客評價' : 'Customer reviews'}</h2>
                <div className="space-y-3">
                  {businessReviews.map((review) => (
                    <article key={review.id} className="rounded-lg border border-[#e2d8cb] bg-[#fbf7f0] p-5">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-semibold text-[#2c2722]">{t(review.title, locale)}</h3>
                        <span className="text-sm text-[#d79526]">{'★'.repeat(review.rating)}</span>
                      </div>
                      <p className="text-sm leading-6 text-[#62584f]">{t(review.content, locale)}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {showPhotoGallery ? (
              <section id="photos" className="border-b border-[#e2d8cb] py-8 last:border-b-0 last:pb-0">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-semibold text-[#2c2722]">{locale === 'zh' ? '照片' : 'Photos'}</h2>
                  </div>
                  <Camera className="h-6 w-6 text-[#bd2730]" aria-hidden="true" />
                </div>

                <div className={isArizona ? styles.photos : 'grid gap-3 sm:grid-cols-4'}>
                  {realPhotos.map((imageUrl, index) => (
                    <div key={`${imageUrl}-${index}`} className="relative h-36 overflow-hidden rounded-lg border border-[#e2d8cb] bg-[#eadfce]">
                      <BusinessImage
                        imageUrl={imageUrl}
                        label={`${displayName} ${locale === 'zh' ? '照片' : 'photo'} ${index + 1}`}
                        locale={locale}
                        category={category}
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className={isArizona ? styles.aside : 'space-y-5 lg:sticky lg:top-24 lg:self-start'}>
            {leadWithLocation ? null : renderLocationCard()}

            {showContactPanel ? (
              <section className={panel}>
                <h2 className="mb-4 text-lg font-semibold text-[#2c2722]">{locale === 'zh' ? '聯絡資訊' : 'Contact'}</h2>
                <div className={isArizona ? styles.contact : 'space-y-3 text-sm text-[#5f554c]'}>
                  {!isArizona && business.phone && phoneLink ? (
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-[#bd2730]" aria-hidden="true" />
                      <a href={phoneLink} data-contact-action="call" className="font-semibold text-[#bd2730] hover:text-[#8f1c22]">
                        {business.phone}
                      </a>
                    </div>
                  ) : null}
                  {business.email && emailHref ? (
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-[#5f554c]" aria-hidden="true" />
                      <a href={emailHref} className="transition hover:text-[#bd2730]">
                        {business.email}
                      </a>
                    </div>
                  ) : null}
                  {contactWebsite ? (
                    <div className="flex items-center gap-3">
                      <Globe2 className="h-4 w-4 text-[#5f554c]" aria-hidden="true" />
                      <a
                        href={contactWebsite}
                        target="_blank"
                        rel="noreferrer"
                        data-contact-action={contactWebsite === menuHref ? undefined : 'website'}
                        className="transition hover:text-[#bd2730]"
                      >
                        {contactWebsiteLabel}
                      </a>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {business.hours.length > 0 ? (
              <section id="hours" className={panel}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-[#2c2722]">
                    {isArizona ? <Clock3 aria-hidden="true" /> : null}
                    {locale === 'zh' ? '營業時間' : 'Business hours'}
                  </h2>
                  {hoursToday ? (
                    <span
                      data-testid="hours-today-heading"
                      data-hours-state={isArizona ? hoursToday.state : undefined}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        hoursToday.state === 'open' ? 'bg-[#e4efe2] text-[#3f6b3d]' : 'bg-[#f6e3e1] text-[#a3272f]'
                      }`}
                    >
                      {hoursToday.status}
                    </span>
                  ) : null}
                </div>
                {isArizona ? (
                  <dl className={styles.hours}>
                    {Array.from(hoursByLabel, ([label, times]) => (
                      <div key={label}>
                        <dt>{scheduleLabel(label, locale)}</dt>
                        <dd>{times.map((time, index) => <span key={index}>{time}</span>)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <div className="space-y-2">
                    {business.hours.map((row, index) => (
                      <div key={`${row.label}-${index}`} className="flex items-center justify-between gap-4 rounded-md bg-[#f7f1e8] px-3 py-2 text-sm">
                        <span className="font-semibold text-[#3b332d]">{businessHoursLabel(row.label, locale)}</span>
                        <span className="text-right text-[#6d6258]">{businessHoursValue(row.value, locale)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {owner ? (
              <section className={panel}>
                <h2 className="mb-4 text-lg font-semibold text-[#2c2722]">{locale === 'zh' ? '商家擁有者' : 'Business owner'}</h2>
                <div className="flex items-center gap-3">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-lg text-sm font-bold text-white ${owner.avatarColor}`}>
                    {owner.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-[#2c2722]">
                      <span lang="en">{owner.name}</span> · <span lang="zh">{owner.nameZh}</span>
                    </p>
                    <p className="text-sm text-[#766b61]">{owner.city}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-[#6d6258]">{t(owner.bio, locale)}</p>
              </section>
            ) : null}

            {!isArizona ? trustPanel : null}
          </aside>
          {isArizona ? trustPanel : null}
        </div>

        {showInquiryForm ? (
          <section id="inquiry" className={styles.inquiry}>
            <BusinessInquiryForm
              intakeOnly={intakeOnly}
              medical={business.categorySlug === 'medical'}
              businessName={displayName}
              businessSlug={business.slug}
              locale={locale}
              privacyHref={withLocale(locale, '/privacy')}
            />
          </section>
        ) : null}

        {/* One small row instead of the "Community corrections" block and its sign-in box (#598).
            The report form (or the sign-in prompt) opens from the row. */}
        {!readOnly ? (
          <section
            id="report"
            data-testid="report-row"
            aria-label={locale === 'zh' ? '回報問題' : 'Report a problem'}
            className="mt-8 flex flex-wrap items-baseline gap-x-6 gap-y-3 border-t border-[#e2d8cb] pt-5 text-sm text-[#5f554c]"
          >
            {isArizona ? <BusinessCorrectionForm slug={business.slug} locale={locale} intakeOnly={intakeOnly} /> : null}
            {!intakeOnly && (
              <>
                <details className="[&[open]]:basis-full">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-[#3d342e] transition hover:text-[#bd2730] [&::-webkit-details-marker]:hidden">
                    <Flag className="h-4 w-4" aria-hidden="true" />
                    {locale === 'zh' ? '回報問題' : 'Report a problem'}
                  </summary>
                  <div className="mt-3 max-w-2xl">
                    <ReportIssueForm entitySlug={business.slug} entityType="business" locale={locale} />
                  </div>
                </details>
                {/* Kept from the Advertise page work (#409), as a small link. */}
                <Link
                  href={withLocale(locale, advertisePath)}
                  className="font-semibold text-[#3d342e] transition hover:text-[#bd2730]"
                >
                  {locale === 'zh' ? '推廣這家商家' : 'Promote this business'}
                </Link>
              </>
            )}
          </section>
        ) : null}

        {/* Hidden when no listing in the category is worth suggesting (#473). */}
        {relatedCategoryBusinesses.length > 0 ? (
          <section className={isArizona ? styles.related : 'mt-8 space-y-4 border-t border-[#e2d8cb] pt-8'}>
            <div className={isArizona ? styles.relatedHeading : 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'}>
              <h2 className="text-2xl font-semibold text-[#2c2722]">
                {isArizona
                  ? relatedAllInSameCity
                    ? (locale === 'zh' ? `更多${cityName}商家` : `More in ${cityName}`)
                    : (locale === 'zh' ? `更多${categoryLabel}商家` : `More in ${categoryLabel}`)
                  : relatedAllInSameCity
                  ? locale === 'zh'
                    ? '同城市／分類的其他選擇'
                    : 'More options in the same city and category'
                  : locale === 'zh'
                    ? '同分類的其他選擇'
                    : 'More options in this category'}
              </h2>
              {category ? (
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  <Link
                    href={withLocale(locale, metroCategoryPath(category.slug))}
                    className="text-sm font-semibold text-[#bd2730] hover:text-[#8f1c22]"
                  >
                    {getMetroCategoryTitle(category, site, locale)}
                  </Link>
                  {relatedCategoryBusinesses.length > 0 ? (
                    <Link
                      href={withLocale(locale, cityCategoryPath(business.city, category.slug))}
                      className="text-sm font-semibold text-[#bd2730] hover:text-[#8f1c22]"
                    >
                      {isArizona
                        ? (locale === 'zh' ? `探索${cityName}` : `Explore ${cityName}`)
                        : (locale === 'zh' ? '查看城市頁面' : 'View city landing page')}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {relatedCategoryBusinesses.map((item) => (
                <BusinessCard
                  key={item.id}
                  business={item}
                  locale={locale}
                  hideIllustration
                  localizedLocationLabel={item.address ?? item.serviceAreaText ?? `${item.city}, ${site.stateCode}`}
                  stateLabel={site.stateCode || site.stateRegion}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
