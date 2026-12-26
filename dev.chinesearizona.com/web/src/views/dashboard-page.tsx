import { ChevronRight, ExternalLink, Plus, UserRound } from 'lucide-react';
import Link from 'next/link';

import { BusinessImage } from '@/components/BusinessImage';
import { CategoryIcon } from '@/components/CategoryIcon';
import { BusinessCard } from '@/components/BusinessCard';
import { EmptyState } from '@/components/EmptyState';
import { DashboardAccessNotice } from '@/components/auth/DashboardAccessNotice';
import { InquiryList, ListingLeadCounts, hasLeads } from '@/components/directory/BusinessLeadPanels';
import { BusinessPhotoEditor } from '@/components/directory/BusinessPhotoEditor';
import { OwnedBusinessDeleteButton } from '@/components/directory/OwnedBusinessDeleteButton';
import { OwnerNextSteps } from '@/components/directory/OwnerNextSteps';
import { getBusinessCategories } from '@/lib/content';
import { isIllustrationImageUrl } from '@/lib/directory-ai-replacements';
import { isSupabaseConfigured } from '@/lib/supabase';
import { isDataServiceConfigured } from '@/lib/directory-database';
import { getDirectoryBusinesses } from '@/lib/directory';
import {
  getBusinessLeadCounts,
  getRecentBusinessInquiries,
  type BusinessInquirySummary,
  type BusinessLeadCounts,
} from '@/lib/business-leads';
import {
  confirmListingPlanCheckoutForProfile,
  getListingPlanAvailability,
  getListingPlanStatesForOwnerBusinesses,
} from '@/lib/listing-plans';
import {
  listingPlanReturnMessage,
  type ListingPlanCheckoutOutcome,
  type ListingPlanOwnerState,
} from '@/lib/listing-plan-offers';
import { getPendingBusinessClaimsForProfile } from '@/lib/directory-moderation';
import { ListingPlanPanel } from '@/components/directory/ListingPlanPanel';
import { BusinessBilingualDetailsEditor } from '@/components/directory/BusinessBilingualDetailsEditor';
import { BusinessBasicsEditor } from '@/components/directory/BusinessBasicsEditor';
import { businessBasicsOf, type BusinessBasics } from '@/lib/business-basics';
import { getStoredBusinessBasics } from '@/lib/directory-owner';
import { getDirectoryAdCampaignsForOwnerBusinesses } from '@/lib/directory-ads';
import {
  descriptiveImageAlt,
  directoryStatusLabel,
  profileRoleLabel,
  t,
  verificationStateLabel,
} from '@/lib/i18n';
import { ensureProfileForAuthUser } from '@/lib/profile-auth';
import { withLocale } from '@/lib/routing';
import { getServerUserFromCookies } from '@/lib/server-auth';
import type { Business, DirectoryAdCampaign, Locale } from '@/lib/types';
import { bilingualDetailsOf } from '@/views/site-page-shared';

function dashboardCampaignStatusLabel(status: DirectoryAdCampaign['status'], locale: Locale) {
  const labels: Record<DirectoryAdCampaign['status'], { en: string; zh: string }> = {
    pending_payment: { en: 'Pending payment', zh: '待付款' },
    active: { en: 'Sponsored', zh: '贊助中' },
    paused: { en: 'Paused', zh: '已暫停' },
    cancelled: { en: 'Cancelled', zh: '已取消' },
    exhausted: { en: 'Budget spent', zh: '預算用盡' },
    expired: { en: 'Expired', zh: '已到期' },
  };

  return locale === 'zh' ? labels[status].zh : labels[status].en;
}

// One edit tool as a row that opens in place, so every tool is on the first
// phone screen (#631). A row the owner opened stays open after saving.
function DashboardToolSection({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <details id={id} className="group/tool scroll-mt-24">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 outline-none transition-colors hover:bg-[#fff8ef] focus-visible:ring-2 focus-visible:ring-brand-200 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-semibold text-slate-950">{title}</span>
          <span className="block text-sm leading-5 text-slate-500">{hint}</span>
        </span>
        <ChevronRight
          className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open/tool:rotate-90"
          aria-hidden="true"
        />
      </summary>
      <div className="px-3 pb-4 sm:px-4">{children}</div>
    </details>
  );
}

// One listing on the owner dashboard (#631): its name and public link, then
// its edit tools as rows that open in place (basics, photos, bilingual details,
// hide), and the plan offer once after them.
function ManagedBusinessWorkspaceRow({
  business,
  locale,
  campaign,
  listingPlansAvailable,
  listingPlansMockMode,
  listingPlanStates,
  checkoutOutcome,
  defaultOpen,
  storedBasics,
  leadCounts,
  inquiries,
}: {
  business: Business;
  // Stored phone, website, hours and descriptions (#576); falls back to the listing.
  storedBasics?: BusinessBasics;
  locale: Locale;
  campaign?: DirectoryAdCampaign;
  listingPlansAvailable: boolean;
  listingPlansMockMode: boolean;
  listingPlanStates: ListingPlanOwnerState[];
  checkoutOutcome?: ListingPlanCheckoutOutcome;
  // Open when it's the owner's only listing or the one they just paid for or
  // asked to see, so plans and payment notes are not hidden (#451).
  defaultOpen: boolean;
  leadCounts?: BusinessLeadCounts;
  inquiries: BusinessInquirySummary[];
}) {
  const zh = locale === 'zh';
  const slug = business.slug;
  const detailHref = withLocale(locale, `/business/${slug}`);
  const photoCount = (business.heroImage ? 1 : 0) + business.gallery.length;
  const statusLabel = business.status ? directoryStatusLabel(business.status, locale) : zh ? '已收錄' : 'Listed';
  const verificationLabel = business.verificationState
    ? verificationStateLabel(business.verificationState, locale)
    : zh
      ? '未驗證'
      : 'Unverified';
  // Only a placement that is on gets a word; "not active" is left out.
  const placementLabel = campaign
    ? dashboardCampaignStatusLabel(campaign.status, locale)
    : business.paidPlans?.includes('sponsored-category')
      ? zh
        ? '贊助版位'
        : 'Sponsored spot'
      : business.sponsored || business.legacySponsored
        ? zh
          ? '人工精選'
          : 'Manual placement'
        : undefined;
  return (
    <details
      id={`listing-${slug}`}
      open={defaultOpen}
      className="group overflow-hidden rounded-[1.2rem] border border-slate-200/80 bg-white/80 shadow-[0_18px_45px_rgba(74,49,27,0.055)] open:bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 outline-none transition duration-300 hover:bg-[#fff8ef] focus-visible:ring-2 focus-visible:ring-brand-200 [&::-webkit-details-marker]:hidden">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#eadccb] text-brand-700">
          {/* The listing's own photo, or its category icon: never an AI illustration (#603). */}
          {business.heroImage && !isIllustrationImageUrl(business.heroImage) ? (
            <BusinessImage
              imageUrl={business.heroImage}
              label={descriptiveImageAlt(t(business.name, locale), 'business', locale)}
              locale={locale}
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <CategoryIcon
              icon={getBusinessCategories().find((item) => item.slug === business.categorySlug)?.icon ?? 'briefcase'}
              className="h-6 w-6"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold tracking-tight text-slate-950">{t(business.name, locale)}</h3>
          <p className="mt-0.5 truncate text-sm text-slate-500">
            {business.address ?? business.serviceAreaText ?? `${business.city}, AZ`}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 text-xs font-semibold text-slate-600">
            <span>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{verificationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{zh ? `${photoCount} 張照片` : photoCount === 1 ? '1 photo' : `${photoCount} photos`}</span>
            {placementLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{placementLabel}</span>
              </>
            ) : null}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-90" />
      </summary>

      <div className="space-y-4 border-t border-slate-200/80 bg-[#fffdfa] px-4 py-5">
        <Link
          href={detailHref}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition duration-300 hover:border-brand-200 hover:text-brand-800"
        >
          {zh ? '查看公開頁面' : 'View public page'}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>

        <ListingLeadCounts counts={leadCounts} locale={locale} />

        <div className="divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          {inquiries.length > 0 ? (
            <DashboardToolSection
              id={`inquiries-${slug}`}
              title={zh ? `最近的詢價（${inquiries.length}）` : `Recent inquiries (${inquiries.length})`}
              hint={zh ? '客人透過商家頁送出的詢價' : 'Sent by customers from your listing page'}
            >
              <InquiryList inquiries={inquiries} locale={locale} showBusiness={false} />
            </DashboardToolSection>
          ) : null}
          <DashboardToolSection
            id={`basics-${slug}`}
            title={zh ? '基本資料' : 'Basics'}
            hint={zh ? '電話、網站、地址、營業時間與介紹' : 'Phone, website, address, hours and description'}
          >
            <BusinessBasicsEditor
              businessSlug={slug}
              initialBasics={storedBasics ?? businessBasicsOf(business)}
              locale={locale}
            />
          </DashboardToolSection>
          <DashboardToolSection
            id={`photos-${slug}`}
            title={zh ? '照片' : 'Photos'}
            hint={zh ? `目前 ${photoCount} 張，可從手機選擇照片` : `${photoCount} now; choose photos from your phone`}
          >
            <BusinessPhotoEditor business={business} locale={locale} />
          </DashboardToolSection>
          <DashboardToolSection
            id={`bilingual-${slug}`}
            title={zh ? '雙語資訊' : 'Bilingual details'}
            hint={zh ? '語言、微信、付款方式與專業類別' : 'Languages, WeChat, payment and profession'}
          >
            <BusinessBilingualDetailsEditor
              businessSlug={slug}
              categorySlug={business.categorySlug}
              initialDetails={bilingualDetailsOf(business)}
              locale={locale}
            />
          </DashboardToolSection>
          <DashboardToolSection
            id={`hide-${slug}`}
            title={zh ? '隱藏商家' : 'Hide listing'}
            hint={zh ? '從網站上移除，資料與照片會保留' : 'Take it off the site; details and photos are kept'}
          >
            <OwnedBusinessDeleteButton business={business} locale={locale} />
          </DashboardToolSection>
        </div>

        <ListingPlanPanel
          available={listingPlansAvailable}
          business={business}
          checkoutOutcome={checkoutOutcome}
          locale={locale}
          mockMode={listingPlansMockMode}
          states={listingPlanStates}
        />
        {/* The pay-per-click "Sponsored placement" panel is hidden (#468): it is not on the
            approved price list, and per-click billing conflicts with the flat-fee rule for
            realtors. DirectoryAdCampaignPanel and its API stay in the code for later. */}
      </div>
    </details>
  );
}

// Query string Stripe Checkout sends owners back with, plus `business` to open
// one listing's plans from the next-step card.
export type DashboardSearchParams = {
  business?: string;
  listingPlan?: string;
  session_id?: string;
  // 'approved' after an instant claim approval (#537).
  claim?: string;
};

// Saves the plan as soon as the owner is back from a paid checkout, without
// waiting for the webhook (#449). A failure here only falls back to the
// webhook, so it never breaks the dashboard.
async function confirmReturnedPlanCheckout(
  profileId: string | undefined,
  searchParams: DashboardSearchParams
): Promise<ListingPlanCheckoutOutcome | undefined> {
  if (!profileId || searchParams.listingPlan !== 'success' || !searchParams.session_id) {
    return undefined;
  }

  try {
    return await confirmListingPlanCheckoutForProfile({
      checkoutSessionId: searchParams.session_id,
      businessSlug: searchParams.business,
      profileId,
    });
  } catch {
    console.error('[dashboard] Unable to confirm the returned plan checkout.');
    return undefined;
  }
}

export async function DashboardPageView({
  locale,
  searchParams = {},
}: {
  locale: Locale;
  searchParams?: DashboardSearchParams;
}) {
  const user = await getServerUserFromCookies();
  const normalizedUserEmail = user?.email?.trim().toLowerCase() ?? '';
  const profilePromise = user ? ensureProfileForAuthUser(user) : Promise.resolve(null);
  // Confirm before loading listings so a plan bought a moment ago shows as on.
  const planCheckoutOutcome = await profilePromise.then((loadedProfile) =>
    confirmReturnedPlanCheckout(loadedProfile?.id, searchParams)
  );
  const [profile, ownerBusinesses] = await Promise.all([
    profilePromise,
    getDirectoryBusinesses({}, { includeNonPublic: true, limit: 500 }),
  ]);
  const managedBusinesses = profile
    ? ownerBusinesses.filter((business) => business.ownerProfileSlug === profile.slug)
    : [];
  const claimableBusinesses = normalizedUserEmail
    ? ownerBusinesses.filter((business) => {
        if (managedBusinesses.some((managedBusiness) => managedBusiness.id === business.id)) {
          return false;
        }

        if (business.ownerProfileSlug) {
          return false;
        }

        return (business.email?.trim().toLowerCase() ?? '') === normalizedUserEmail;
      })
    : [];
  const adCampaignsByBusinessId: Map<string, DirectoryAdCampaign> = profile
    ? await getDirectoryAdCampaignsForOwnerBusinesses(profile.id, managedBusinesses)
    : new Map<string, DirectoryAdCampaign>();
  const managedBusinessIds = managedBusinesses.map((business) => business.id);
  const [
    leadCounts,
    recentInquiries,
    listingPlanAvailability,
    listingPlanStatesByBusinessId,
    pendingClaims,
  ] = await Promise.all([
    getBusinessLeadCounts({ businessIds: managedBusinessIds, failOnError: true }).catch(() => null),
    getRecentBusinessInquiries({ businessIds: managedBusinessIds, limit: 10 }),
    getListingPlanAvailability(),
    getListingPlanStatesForOwnerBusinesses(managedBusinesses, profile?.id),
    profile ? getPendingBusinessClaimsForProfile(profile.id) : Promise.resolve([]),
  ]);
  const storedBasicsByBusinessId = await getStoredBusinessBasics(managedBusinessIds);
  const listingPlansAvailable = listingPlanAvailability.mode !== 'read_only';
  const focusBusinessSlug =
    managedBusinesses.length === 1 ? managedBusinesses[0].slug : searchParams.business;
  const returnedFrom =
    searchParams.listingPlan === 'success' || searchParams.listingPlan === 'cancelled'
      ? searchParams.listingPlan
      : undefined;
  const focusIsOwned = managedBusinesses.some((business) => business.slug === searchParams.business);
  const returnNotice =
    returnedFrom && focusIsOwned
      ? listingPlanReturnMessage(returnedFrom, planCheckoutOutcome, locale)
      : searchParams.claim === 'approved' && focusIsOwned
        ? {
            tone: 'success' as const,
            message:
              locale === 'zh'
                ? '已核准：你登入的 Email 與這家商家公開的 Email 相同。下一步：更新資料、加入照片，或看看下方的方案。'
                : 'Approved: you signed in with the email address published for this business. Next: update your details, add photos, or see the plans below.',
          }
        : undefined;
  // Lead counts and inquiries need the service key; without it the dashboard says nothing about leads.
  const showLeads = managedBusinesses.length > 0 && isDataServiceConfigured();
  const leadCountsById = new Map((leadCounts ?? []).map((row) => [row.businessId, row]));
  const anyLeads = showLeads && managedBusinesses.some((business) => hasLeads(leadCountsById.get(business.id)));
  const claimBusinessHref = withLocale(locale, '/add-business');
  const editProfileHref = withLocale(locale, '/dashboard/profile');
  const accountRoleLabel = profileRoleLabel(profile?.role ?? 'member', locale);
  const hasNothingYet =
    managedBusinesses.length === 0 && pendingClaims.length === 0 && claimableBusinesses.length === 0;

  // Phone first (#631): a short header, then what needs the owner (a payment note or a
  // claim under review), then their listing with its tools, then one way to add another.
  // Full width, not the shared shrink-to-fit container: a long listing address
  // would otherwise widen the page past a phone screen.
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
          {locale === 'zh' ? '主理人工作台' : 'Owner workspace'}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          {locale === 'zh' ? '商家後台' : 'Owner dashboard'}
        </h1>
        {user ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <span className="break-all">{user.email}</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              {accountRoleLabel}
            </span>
            <Link
              href={editProfileHref}
              className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-900"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              {locale === 'zh' ? '編輯帳號' : 'Edit profile'}
            </Link>
          </p>
        ) : (
          <p className="text-base leading-7 text-slate-600">
            {locale === 'zh'
              ? '登入後即可在這裡管理商家、追蹤認領與查看帳號相關活動。'
              : 'Sign in to manage listings, follow claims, and view account activity in one place.'}
          </p>
        )}
      </header>

      {isSupabaseConfigured() ? null : (
        <DashboardAccessNotice locale={locale} email={user?.email ?? ''} role={profile?.role ?? 'member'} />
      )}

      {/* What needs the owner comes first: a payment note or a claim under review (#451). */}
      <OwnerNextSteps locale={locale} pendingClaims={pendingClaims} returnNotice={returnNotice} />

      {user && managedBusinesses.length > 0 ? (
        <section id="your-businesses" aria-labelledby="your-businesses-title" className="space-y-3">
          <h2 id="your-businesses-title" className="text-xl font-semibold tracking-tight text-slate-950">
            {locale === 'zh' ? '你的商家' : managedBusinesses.length === 1 ? 'Your listing' : 'Your listings'}
          </h2>
          {showLeads && !leadCounts ? (
            <p role="status">{locale === 'zh' ? '目前無法載入點擊和詢價統計。' : 'Tap and inquiry counts are unavailable.'}</p>
          ) : showLeads && !anyLeads ? (
            <p className="text-sm leading-6 text-slate-500">
              {locale === 'zh'
                ? '本月尚未記錄聯絡按鈕點擊或詢價。'
                : 'No contact button taps or saved inquiries recorded this month.'}
            </p>
          ) : null}
          {managedBusinesses.map((business) => (
            <ManagedBusinessWorkspaceRow
              key={business.id}
              business={business}
              campaign={adCampaignsByBusinessId.get(business.id)}
              locale={locale}
              listingPlansAvailable={listingPlansAvailable}
              listingPlansMockMode={listingPlanAvailability.mode === 'mock'}
              listingPlanStates={listingPlanStatesByBusinessId.get(business.id) ?? []}
              checkoutOutcome={business.slug === searchParams.business ? planCheckoutOutcome : undefined}
              defaultOpen={business.slug === focusBusinessSlug}
              storedBasics={storedBasicsByBusinessId.get(business.id)}
              leadCounts={showLeads ? leadCountsById.get(business.id) : undefined}
              inquiries={
                showLeads ? recentInquiries.filter((inquiry) => inquiry.business?.slug === business.slug) : []
              }
            />
          ))}
        </section>
      ) : null}

      {user && claimableBusinesses.length > 0 ? (
        <section className="space-y-4 rounded-[1.6rem] border border-brand-100 bg-brand-50/50 p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">
              {locale === 'zh' ? '待你認領的商家' : 'Listings ready to claim'}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
              {locale === 'zh'
                ? '我們找到聯絡 Email 與目前帳號相符、但尚未綁定主理人的商家。送出認領後，我們會沿用這筆資料繼續處理。'
                : 'We found listings whose contact email matches this account but are not yet connected to an owner profile. Use the claim flow to confirm ownership and keep the existing listing data.'}
            </p>
          </div>
          <div className="space-y-4">
            {claimableBusinesses.map((business) => {
              const businessClaimHref = withLocale(
                locale,
                `/add-business?businessSlug=${encodeURIComponent(business.slug)}&businessName=${encodeURIComponent(business.name.en)}`
              );

              return (
                <div key={business.id} className="space-y-3 border-t border-brand-100 pt-4 first:border-t-0 first:pt-0">
                  <BusinessCard business={business} locale={locale} />
                  <Link
                    href={businessClaimHref}
                    className="inline-flex items-center rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white transition duration-300 hover:bg-brand-800"
                  >
                    {locale === 'zh' ? '認領這筆商家' : 'Claim this listing'}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* One way to claim or add a business, below the owner's own listing (#631). */}
      {user && hasNothingYet ? (
        <EmptyState
          title={locale === 'zh' ? '目前還沒有可管理的商家' : 'No managed listings yet'}
          description={
            locale === 'zh'
              ? '認領你的商家頁面（免費），核准後就能在這裡更新資料、加入照片並查看客人聯絡次數。'
              : 'Claim your business page (free). Once it is approved, you can update details, add photos and see how customers reach you here.'
          }
          actionLabel={locale === 'zh' ? '認領或新增商家' : 'Claim or add a business'}
          actionHref={claimBusinessHref}
        />
      ) : user ? (
        <Link
          href={claimBusinessHref}
          className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-slate-200/80 bg-white/80 px-4 py-4 text-sm transition-colors hover:border-brand-200"
        >
          <span>
            <span className="block font-semibold text-slate-950">
              {locale === 'zh' ? '還有其他商家嗎？' : 'Another business?'}
            </span>
            <span className="mt-0.5 block text-slate-600">
              {locale === 'zh' ? '認領或新增商家，認領免費。' : 'Claim or add a business. Claiming is free.'}
            </span>
          </span>
          <Plus className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
