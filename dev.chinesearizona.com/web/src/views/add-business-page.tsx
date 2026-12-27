import { CheckCircle2, Search, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';

import { BusinessClaimForm } from '@/components/forms/BusinessClaimForm';
import { advertisePath } from '@/lib/advertise';
import { authLoginOptions } from '@/lib/auth-login-options';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { getBusinessCategories } from '@/lib/content';
import { getDirectoryBusinessBySlug, getDirectoryBusinesses } from '@/lib/directory';
import { t } from '@/lib/i18n';
import { getLocalizedCityName } from '@/lib/metro-categories';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile, hasLiveDirectoryData, type SiteProfile } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

export async function AddBusinessPageView({
  locale,
  searchParams,
  site = defaultSiteProfile,
}: {
  locale: Locale;
  searchParams?: {
    businessName?: string;
    businessSlug?: string;
  };
  site?: SiteProfile;
}) {
  if (site.key === defaultSiteProfile.key && (isReadOnlyDirectory() || isPublicIntakeOnly())) {
    return (
      <section className="mx-auto max-w-2xl space-y-4 px-4 py-12">
        <h1 className="text-3xl font-semibold">{locale === 'zh' ? '暫停受理商家申請' : 'Business requests are paused'}</h1>
        <p>{locale === 'zh' ? '目前仍可瀏覽商家目錄。請稍後再試。' : 'You can still browse the directory. Please try again later.'}</p>
        <Link className="font-semibold underline" href={withLocale(locale, '/business')}>
          {locale === 'zh' ? '瀏覽商家目錄' : 'Browse businesses'}
        </Link>
      </section>
    );
  }
  const loginOptions = authLoginOptions();
  const approvalStep = loginOptions.googleLogin
    ? locale === 'zh'
      ? '若商家符合資格，且你的 Google Email 與商家登記的專用 Email 相同，認領會立即核准。其他申請由我們人工審核，通常在一個工作天內完成。'
      : 'Eligible claims are approved right away when your Google email matches the listing’s unique business address. Other claims are reviewed by hand, usually within one business day.'
    : locale === 'zh'
      ? '申請由我們人工審核，通常在一個工作天內完成。'
      : 'We review requests by hand, usually within one business day.';
  const businesses = hasLiveDirectoryData(site) ? await getDirectoryBusinesses({}, { limit: 200, site }) : [];
  // From a listing's claim strip: look the listing up by its slug (not only in the
  // first 200), so the page names it in this locale and knows its category and city.
  const claimedBusiness =
    searchParams?.businessSlug && hasLiveDirectoryData(site)
      ? await getDirectoryBusinessBySlug(searchParams.businessSlug, { site })
      : undefined;
  const claimedCategory = claimedBusiness
    ? getBusinessCategories().find((item) => item.slug === claimedBusiness.categorySlug)
    : undefined;
  const claimingListing = claimedBusiness
    ? {
        name: t(claimedBusiness.name, locale),
        place: [claimedCategory ? t(claimedCategory.name, locale) : undefined, getLocalizedCityName(claimedBusiness.city, site, locale)]
          .filter(Boolean)
          .join(' · '),
      }
    : undefined;
  const trustFacts = [
    {
      icon: ShieldCheck,
      title: loginOptions.googleLogin
        ? (locale === 'zh' ? '快速核准' : 'Quick approval')
        : (locale === 'zh' ? '認領審核' : 'Claim review'),
      description: approvalStep,
    },
    {
      icon: Search,
      title: locale === 'zh' ? '先查重複' : 'Duplicate check',
      description:
        locale === 'zh'
          ? '先搜尋既有商家，避免目錄重複。'
          : 'Search existing coverage before creating a second profile.',
    },
    {
      icon: UserRound,
      title: locale === 'zh' ? '綁定主理人' : 'Owner access',
      description:
        locale === 'zh'
          ? '核准後可進入後台維護商家資料。'
          : 'Approved owners can maintain the listing from the dashboard.',
    },
  ];
  const workflowSteps = [
    {
      label: '01',
      title: locale === 'zh' ? '登入商家主理人帳號' : 'Log in with an owner account',
      description:
        locale === 'zh'
          ? '先用商家主理人帳號登入，再找是否已有商家頁面。'
          : 'Use an owner account first, then search for existing listing coverage.',
    },
    {
      label: '02',
      title: locale === 'zh' ? '認領既有商家' : 'Claim existing coverage',
      description: approvalStep,
    },
    {
      label: '03',
      title: locale === 'zh' ? '提交新商家' : 'Submit a new business',
      description:
        locale === 'zh'
          ? '若沒有，送出新商家申請，交由人工審核。'
          : 'If it is not listed, send a new business request for manual review.',
    },
    {
      label: '04',
      title: locale === 'zh' ? '上架與後台管理' : 'Publish and manage',
      description:
        locale === 'zh'
          ? '核准後商家會上架到目錄，主理人可更新資訊、追蹤認領與管理後續內容。'
          : 'Once approved, the business goes live and the owner gets dashboard access for edits, claim tracking, and ongoing management.',
    },
  ];
  // What happens after an owner signs in to claim a listing (#615); the sign-in
  // card above already says how to sign in.
  const claimSteps = [
    {
      title: locale === 'zh' ? '送出認領' : 'Send the claim',
      description: approvalStep,
    },
    {
      title: locale === 'zh' ? '管理你的商家頁面' : 'Manage your listing',
      description:
        locale === 'zh'
          ? '核准後在商家後台更新資料、加入照片，並查看客人的點擊與詢問。'
          : 'Once approved, update details, add photos, and see customer clicks and inquiries in your dashboard.',
    },
  ];
  // What an owner needs to know about money here (#637), in the words the
  // advertise page already uses: what is free, how paid spots are labeled, and
  // that the Featured badge is not for sale. No prices, no new promises.
  const freeAndPaid = [
    locale === 'zh'
      ? '認領商家頁和基本雙語商家頁都免費。'
      : 'Claiming your page and the basic bilingual listing are free.',
    locale === 'zh' ? '所有付費版位都會標示「贊助」。' : 'Every paid placement is labeled "Sponsored".',
    locale === 'zh'
      ? '「精選」標章由編輯挑選，絕不販售。'
      : 'The "Featured" badge is chosen by our editors and is never sold.',
  ];
  const isDefaultSite = site.key === defaultSiteProfile.key;
  const directoryLabel = isDefaultSite
    ? locale === 'zh'
      ? '華人商家目錄'
      : 'ChineseArizona business directory'
    : locale === 'zh'
      ? `${site.brandName} 商家目錄`
      : `${site.brandName} business directory`;
  // Says what an owner can do here, not what the platform does (issue #509).
  const heroLead = locale === 'zh' ? '認領你的商家頁面，完全免費。' : "Claim your business page. It's free.";

  // From a listing's "Claim this listing free" link (#543).
  const claimingExisting = Boolean(searchParams?.businessSlug);
  // Shown under the sign-in card only (#615): once signed in, the form says the same
  // by its Send button.
  const claimNextSteps = (
    <div key="claim-next-steps" className="border-y border-[#d9cbbd] bg-[#f7f1e8]">
      <h2 className="border-b border-[#ded2c5] p-5 text-xl font-semibold leading-tight text-[#2c2722] [font-family:var(--font-display)]">
        {locale === 'zh' ? '接下來會怎樣' : 'What happens next'}
      </h2>
      <ol className="divide-y divide-[#ded2c5]">
        {claimSteps.map((step, index) => (
          <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-3 px-5 py-4">
            <span className="text-sm font-black text-[#bd2730] [font-variant-numeric:tabular-nums]">
              {index + 1}
            </span>
            <span>
              <span className="block text-sm font-semibold text-[#3d342e]">{step.title}</span>
              <span className="mt-1 block text-sm leading-6 text-[#6d6258]">{step.description}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
  const formSection = (
    <section className="border-b border-[#ded5c9] bg-[#fbf7f0]">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start xl:grid-cols-[minmax(0,1fr)_400px]">
          <BusinessClaimForm
            {...loginOptions}
            locale={locale}
            businesses={businesses}
            initialBusinessName={searchParams?.businessName}
            initialBusinessSlug={searchParams?.businessSlug}
            claimingListing={claimingListing}
            signedOutNextSteps={claimingExisting ? claimNextSteps : undefined}
          />

          <aside className="homepage-rise homepage-rise-delay-2 lg:sticky lg:top-24 lg:self-start">
            {claimingExisting ? null : (
              <>
                <div className="border-y border-[#d9cbbd] bg-[#f7f1e8]">
                  <div className="border-b border-[#ded2c5] p-5">
                    <p className="text-xs font-semibold tracking-[0.16em] text-[#705e52]">
                      {locale === 'zh' ? '上架流程' : 'LISTING WORKFLOW'}
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-[#2c2722] [font-family:var(--font-display)]">
                      {locale === 'zh' ? '從提交到上架的節奏' : 'From request to live profile'}
                    </h2>
                  </div>

                  <ol className="divide-y divide-[#ded2c5]">
                    {workflowSteps.map((step) => (
                      <li key={step.label} className="grid grid-cols-[3.25rem_1fr] gap-4 p-5">
                        <span className="text-sm font-black text-[#bd2730] [font-variant-numeric:tabular-nums]">
                          {step.label}
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-[#3d342e]">{step.title}</span>
                          <span className="mt-1 block text-sm leading-6 text-[#6d6258]">{step.description}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-5 border-l-4 border-[#bd2730] bg-[#f7f1e8]" data-testid="add-business-free-and-paid">
                  <div className="p-5">
                    <h2 className="text-xl font-semibold leading-tight text-[#2c2722] [font-family:var(--font-display)]">
                      {locale === 'zh' ? '免費與付費' : 'Free and paid'}
                    </h2>
                    <ul className="mt-4 space-y-3 text-sm leading-6 text-[#6d6258]">
                      {freeAndPaid.map((line) => (
                        <li key={line} className="flex gap-3">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#bd2730]" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}

            <div
              id="advertise-plans"
              className={`${claimingExisting ? '' : 'mt-5 '}border border-[#ded2c5] bg-[#fbf7f0] p-5`}
            >
              <h2 className="text-xl font-semibold leading-tight text-[#2c2722] [font-family:var(--font-display)]">
                {locale === 'zh' ? '想讓更多顧客找到你？' : 'Want more customers to find you?'}
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#6d6258]">
                {locale === 'zh'
                  ? '認領永遠免費。可選的付費方案提供更多照片、中英雙語介紹或清楚標示的贊助版位，價格公開透明。'
                  : 'Claiming stays free. Optional paid plans add photos, an English and Chinese write-up or a clearly labeled sponsored spot, with prices published up front.'}
              </p>
              <Link
                href={withLocale(locale, advertisePath)}
                className="mt-4 inline-flex h-10 items-center justify-center rounded-md border border-[#bd2730] bg-white px-4 text-sm font-semibold text-[#bd2730] transition hover:bg-[#bd2730] hover:text-white"
              >
                {locale === 'zh' ? '查看方案與價格' : 'See plans and prices'}
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );

  // From a listing, the claim section is the whole page (#615): the general intro
  // below would repeat "claim free" and name no business.
  if (claimingExisting) {
    return <div className="flex-grow overflow-x-hidden bg-[#f7f1e8] text-[#2c2722]">{formSection}</div>;
  }

  // Opened directly (#634): a short heading and one line, then the sign-in step,
  // so on a phone the owner sees what the page is for and the first action on
  // the first screen. No stock or AI picture; the three boxes follow the form.
  return (
    <div className="flex-grow overflow-x-hidden bg-[#f7f1e8] text-[#2c2722]">
      <section className="border-b border-[#ded5c9] bg-[#f7f1e8]" data-testid="add-business-intro">
        <div className="mx-auto max-w-7xl px-4 pb-5 pt-5 sm:px-6 sm:pb-6 sm:pt-8 lg:px-8">
          <Link
            href={withLocale(locale, '/business')}
            className="text-xs font-semibold text-[#705e52] transition-colors hover:text-[#bd2730]"
          >
            {directoryLabel}
          </Link>
          <h1 className="mt-1 text-[2rem] font-black leading-tight tracking-tight text-[#2c2019] sm:text-5xl [font-family:var(--font-display)]">
            {locale === 'zh' ? '認領或新增商家' : 'Claim or add a business'}
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-7 text-[#6d6258]">
            <span className="font-semibold text-[#bd2730]">{heroLead}</span>{' '}
            {locale === 'zh'
              ? '已在目錄裡就認領，還沒有就新增。'
              : "Claim it if it's already listed, or add it if it's not."}
          </p>
        </div>
      </section>

      {formSection}

      <section className="border-b border-[#ded5c9] bg-[#f7f1e8]" data-testid="add-business-facts">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-7 sm:grid-cols-3 sm:px-6 lg:px-8">
          {trustFacts.map((fact) => {
            const Icon = fact.icon;

            return (
              <div key={fact.title} className="border-l border-[#ddcdbb] pl-4">
                <Icon className="h-5 w-5 text-[#bd2730]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#2c2019]">{fact.title}</p>
                <p className="mt-1 text-xs leading-5 text-[#6d6258]">{fact.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
