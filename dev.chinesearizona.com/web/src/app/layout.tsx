import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { DirectoryMetricsTracker } from '@/components/directory/DirectoryMetricsTracker';
import { directoryMetricsEnabled } from '@/lib/directory-metrics.server';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/wght.css';
import '@fontsource-variable/noto-sans-tc/wght.css';
import '@fontsource-variable/cormorant-garamond/wght.css';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { getSnapshotInfo } from '@/lib/directory-availability';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { getAdSenseClientId } from '@/lib/adsense';
import { localeLangAttribute } from '@/lib/i18n';
import { buildSiteVerification } from '@/lib/seo';
import { PAGE_LOCALE_HEADER } from '@/lib/routing';
import { getLinkableCategorySlugs } from '@/lib/metro-categories';
import { isSiteNewsFresh } from '@/lib/news-freshness.server';
import { getCurrentSiteProfile } from '@/lib/site-config.server';

const configuredAdSenseClientId = getAdSenseClientId();
const iconVersion = '20260423b';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getCurrentSiteProfile();

  return {
    metadataBase: new URL(site.url),
    title: site.brandName,
    description: site.description.en,
    verification: buildSiteVerification(),
    manifest: `/site.webmanifest?v=${iconVersion}`,
    icons: {
      icon: [
        { url: `/favicon-32x32.png?v=${iconVersion}`, type: 'image/png', sizes: '32x32' },
        { url: `/favicon-16x16.png?v=${iconVersion}`, type: 'image/png', sizes: '16x16' },
        { url: `/favicon.ico?v=${iconVersion}`, type: 'image/x-icon' },
      ],
      apple: [{ url: `/apple-touch-icon.png?v=${iconVersion}`, sizes: '180x180', type: 'image/png' }],
      shortcut: [{ url: `/favicon.ico?v=${iconVersion}`, type: 'image/x-icon' }],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = await getCurrentSiteProfile();
  const intakeOnly = isPublicIntakeOnly();
  const sharedFormsPaused = isReadOnlyDirectory();
  const readOnly = site.key === 'arizona' && sharedFormsPaused;
  const snapshot = readOnly ? getSnapshotInfo() : null;
  const requestHeaders = await headers();
  const pageLocale = requestHeaders.get(PAGE_LOCALE_HEADER) === 'zh' ? 'zh' : 'en';
  const adSenseClientId = intakeOnly || requestHeaders.get('x-account-page') === '1' ? null : configuredAdSenseClientId;
  // News stays reachable by URL, but is linked only while it has a recent story.
  const newsIsFresh = await isSiteNewsFresh(site);
  // The footer links only categories with 3+ public listings (#562).
  const linkedCategorySlugs = await getLinkableCategorySlugs(site);

  return (
    <html
      lang={localeLangAttribute(pageLocale)}
      data-site={site.key}
      translate="no"
      className="notranslate"
      suppressHydrationWarning
    >
      <head>
        <meta name="google" content="notranslate" />
        {adSenseClientId ? (
          <meta name="google-adsense-account" content={adSenseClientId} />
        ) : null}
        {adSenseClientId ? (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adSenseClientId}`}
            crossOrigin="anonymous"
          />
        ) : null}
      </head>
      <body
        className="flex min-h-screen flex-col bg-[#f5eee2] font-sans text-slate-800 antialiased"
        suppressHydrationWarning
      >
        {!intakeOnly && site.key === 'arizona' && requestHeaders.get('x-account-page') !== '1' && directoryMetricsEnabled() ? (
          <Suspense fallback={null}><DirectoryMetricsTracker /></Suspense>
        ) : null}
        <AuthProvider disabled={readOnly || intakeOnly}>
          <AppShell readOnly={readOnly || intakeOnly} sharedFormsPaused={sharedFormsPaused} snapshotDate={snapshot?.generatedAt} site={site} newsIsFresh={newsIsFresh} linkedCategorySlugs={linkedCategorySlugs}>
            {children}
          </AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
