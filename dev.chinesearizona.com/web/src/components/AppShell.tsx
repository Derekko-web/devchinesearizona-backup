'use client';

import type { ReactNode } from 'react';
import { Suspense, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { localeLangAttribute } from '@/lib/i18n';
import { isNewsletterUnsubscribePath } from '@/lib/newsletter-fields';
import { localeFromPath, withLocale } from '@/lib/routing';
import type { SiteProfile } from '@/lib/site-config';

type AppShellProps = {
  children: ReactNode;
  site: SiteProfile;
  readOnly?: boolean;
  sharedFormsPaused?: boolean;
  snapshotDate?: string;
  newsIsFresh?: boolean;
  linkedCategorySlugs?: string[];
};

export function AppShell({ children, site, readOnly = false, sharedFormsPaused = false, snapshotDate, newsIsFresh = false, linkedCategorySlugs = [] }: AppShellProps) {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const lang = localeLangAttribute(locale);
  const arizonaIntake = site.key === 'arizona' && readOnly && !sharedFormsPaused;

  const date = snapshotDate && new Intl.DateTimeFormat(locale === 'zh' ? 'zh-TW' : 'en-US', {
    timeZone: 'America/Phoenix', year: 'numeric', month: 'short', day: 'numeric',
  }).format(new Date(snapshotDate));

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Both languages are on the page. Never put a newsletter token into
  // locale links, sign-in destinations or the footer subscription form.
  if (isNewsletterUnsubscribePath(pathname)) {
    return (
      <main id="main-content" tabIndex={-1} lang={lang} className="flex-1 bg-[#f7f1e8]">
        {children}
        <Link href={withLocale(locale, '/')} prefetch={false} referrerPolicy="no-referrer"
          className="mx-auto flex min-h-11 w-fit items-center px-4 font-semibold text-brand-700 underline underline-offset-4">
          {locale === 'zh' ? '回到首頁' : 'Back to home'}
        </Link>
      </main>
    );
  }

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-brand-800">
        {locale === 'zh' ? '跳至主要內容' : 'Skip to main content'}
      </a>
      <Suspense fallback={null}>
        <Navbar readOnly={readOnly} allowSuggestions={arizonaIntake} site={site} newsIsFresh={newsIsFresh} />
      </Suspense>
      <main id="main-content" tabIndex={-1} lang={lang} className="flex flex-1 scroll-mt-24 flex-col">
        {readOnly && date ? (
          <div role="note" className="border-b border-[#e5d7c5] bg-[#fff8ed] px-4 py-2 text-center text-sm leading-5 text-[#63462c]">
            {locale === 'zh'
              ? `商家資料截至 ${date}。帳號與資料更新暫停，請直接聯絡商家確認營業時間。`
              : `Directory as of ${date}. Account changes are paused. Confirm hours directly with the business.`}
          </div>
        ) : null}
        {children}
      </main>
      <Footer showCampaign={arizonaIntake} readOnly={readOnly || sharedFormsPaused} site={site} linkedCategorySlugs={linkedCategorySlugs} newsIsFresh={newsIsFresh} />
    </>
  );
}
