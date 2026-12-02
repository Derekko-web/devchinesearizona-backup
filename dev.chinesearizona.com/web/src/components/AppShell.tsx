'use client';

import type { ReactNode } from 'react';
import { Suspense, useEffect } from 'react';
import { usePathname } from 'next/navigation';

import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { localeLangAttribute } from '@/lib/i18n';
import { localeFromPath } from '@/lib/routing';
import type { SiteProfile } from '@/lib/site-config';

type AppShellProps = {
  children: ReactNode;
  site: SiteProfile;
  newsIsFresh?: boolean;
  linkedCategorySlugs?: string[];
};

export function AppShell({ children, site, newsIsFresh = false, linkedCategorySlugs = [] }: AppShellProps) {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const lang = localeLangAttribute(locale);
  const isMissionControl = pathname === '/mission-control' || pathname.startsWith('/mission-control/');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  if (isMissionControl) {
    return (
      <main lang={lang} className="flex flex-1 flex-col">
        {children}
      </main>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <Navbar site={site} newsIsFresh={newsIsFresh} />
      </Suspense>
      <main lang={lang} className="flex flex-1 flex-col">
        {children}
      </main>
      <Footer site={site} linkedCategorySlugs={linkedCategorySlugs} newsIsFresh={newsIsFresh} />
    </>
  );
}
