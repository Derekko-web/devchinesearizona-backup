'use client';

import { Heart, Languages, MapPin, Tag } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ArizonaBrand } from '@/components/ArizonaBrand';
import styles from './ArizonaChrome.module.css';
import { NewsletterSignupForm } from '@/components/NewsletterSignupForm';
import { localeFromPath, withLocale } from '@/lib/routing';
import { defaultSiteProfile, type SiteProfile } from '@/lib/site-config';

function oppositeCopy(locale: string, en: string, zh: string) {
  return locale === 'zh' ? en : zh;
}

export default function Footer({
  site = defaultSiteProfile,
  linkedCategorySlugs = [],
  readOnly = false,
  showCampaign = false,
  newsIsFresh = false,
}: {
  site?: SiteProfile;
  // Categories with 3+ public listings; others are not linked (#562).
  linkedCategorySlugs?: string[];
  // Same freshness rule that hides the header's News link (#546); the newsletter
  // box promises news only while there is recent news (#614).
  readOnly?: boolean;
  showCampaign?: boolean;
  newsIsFresh?: boolean;
}) {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const featurePillars = [
    {
      icon: Languages,
      title: locale === 'zh' ? '雙語平台' : 'Bilingual Platform',
      subtitle: oppositeCopy(locale, 'English + Chinese guidance', '中英雙語平台'),
      tone: 'text-brand-600 bg-[#f9e8e1]',
    },
    {
      icon: Heart,
      title: locale === 'zh' ? '社區共建' : 'Community Driven',
      subtitle: oppositeCopy(locale, 'Built with local input', '社區共建'),
      tone: 'text-[#c98938] bg-[#f7eedc]',
    },
    {
      // Not "Verified": most listings come from public sources (issue #457).
      icon: Tag,
      title: locale === 'zh' ? '標示清楚' : 'Clear labels',
      subtitle: oppositeCopy(locale, 'Sponsored is always marked', '贊助一律標示'),
      tone: 'text-[#6e8b68] bg-[#e8f0e5]',
    },
    {
      icon: MapPin,
      title: locale === 'zh' ? '本地優先' : 'Local First',
      subtitle: oppositeCopy(locale, site.localCoverageLabel.en, site.localCoverageLabel.zh),
      tone: 'text-[#cf5a6d] bg-[#f9e6eb]',
    },
  ];
  const footerLinks = [
    { href: '/', label: locale === 'zh' ? '首頁' : 'Home' },
    { href: '/business', label: locale === 'zh' ? '商家' : 'Business' },
    { href: '/community', label: locale === 'zh' ? '社區' : 'Community' },
  ];
  const publisherLinks = [
    { href: '/about', label: locale === 'zh' ? '關於' : 'About' },
    { href: '/contact', label: locale === 'zh' ? '聯絡' : 'Contact' },
    ...(readOnly ? [] : [{ href: '/advertise', label: locale === 'zh' ? '廣告合作' : 'Advertise' }]),
    { href: '/privacy', label: locale === 'zh' ? '隱私權' : 'Privacy' },
    { href: '/terms', label: locale === 'zh' ? '條款' : 'Terms' },
    { href: '/editorial-policy', label: locale === 'zh' ? '編輯政策' : 'Editorial Policy' },
  ];
  // Every page links to the landing pages of the categories professionals pay
  // for, so search engines find and rank them. Plain labels: not every listing
  // in a category has said it offers Chinese-language service. Labels match the
  // headings of the pages they open (getMetroCategoryHeading; a test checks it).
  const professionalCategoryLinks =
    site.directory.listingSource.state === 'live'
      ? [
          { slug: 'real-estate', label: locale === 'zh' ? '房地產經紀' : 'Realtors & Real Estate' },
          { slug: 'legal-finance', label: locale === 'zh' ? '律師、會計與保險' : 'Lawyers, Accountants & Insurance' },
          { slug: 'medical', label: locale === 'zh' ? '醫師與診所' : 'Doctors & Clinics' },
          { slug: 'education', label: locale === 'zh' ? '學校與補習' : 'Schools & Tutoring' },
          { slug: 'home-services', label: locale === 'zh' ? '居家維修' : 'Home Services' },
        ].filter((item) => site.directory.categorySlugs.includes(item.slug) && linkedCategorySlugs.includes(item.slug))
      : [];

  const newsletter = !readOnly && (
    <div className="lg:border-l lg:border-[#e5d8ca] lg:pl-4">
      <div className="grid gap-1.5">
        <div className="min-w-0">
          <h4 className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold tracking-tight text-[#2d211b]">
            <span>{locale === 'zh' ? '訂閱社區資訊' : 'Stay Connected'}</span>
            <span className="text-[10px] font-medium text-[#705e52]">
              {locale === 'zh' ? 'Stay Connected' : '訂閱社區資訊'}
            </span>
          </h4>
          <p className="mt-1 text-[10px] leading-[1.25] text-[#6f5b50]">
            {newsIsFresh
              ? locale === 'zh'
                ? '接收最新新聞、活動與商家更新。'
                : 'Get the latest news, events, and business updates.'
              : locale === 'zh'
                ? '接收活動與商家更新。'
                : 'Get event and business updates.'}
          </p>
        </div>

        <NewsletterSignupForm
          locale={locale}
          brandName={site.brandName}
          privacyHref={withLocale(locale, '/privacy')}
        />
      </div>
    </div>
  );

  if (site.key === 'arizona') {
    const zh = locale === 'zh';
    return (
      <footer className={styles.footer}>
        <div className="az-wrap">
          <div className={styles.footerMain}>
            <div>
              <ArizonaBrand locale={locale} />
              <nav aria-label={zh ? '常用連結' : 'Explore'}>
                {[...footerLinks, { href: '/relocation-guide', label: zh ? '搬家指南' : 'Relocation Guide' }].map(item => (
                  <Link key={item.href} href={withLocale(locale, item.href)}>{item.label}</Link>
                ))}
              </nav>
            </div>
            {professionalCategoryLinks.length > 0 && (
              <nav aria-label={zh ? '專業服務分類' : 'Professional services'} className={styles.professionals}>
                <p>{zh ? '找專業服務' : 'Find a professional'}</p>
                {professionalCategoryLinks.map(item => (
                  <Link key={item.slug} href={withLocale(locale, '/business/category/' + item.slug)} prefetch={false}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
            {newsletter && <div className={styles.newsletter}>{newsletter}</div>}
          </div>
          <nav aria-label={zh ? '關於本站' : 'About this site'} className={styles.legal}>
            {showCampaign && (
              <Link href={withLocale(locale, '/contact?topic=campaign')} prefetch={false}>
                {zh ? '商家雙語文案' : 'Bilingual campaigns'}
              </Link>
            )}
            {publisherLinks.map(item => (
              <Link key={item.href} href={withLocale(locale, item.href)} prefetch={false}>{item.label}</Link>
            ))}
          </nav>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full border-t border-[#dccab6] bg-[#faf6f0] text-[#4a382d]">
      <div className="px-3 py-2.5 sm:px-4 lg:py-2 xl:px-5">
        <div className="mx-auto flex max-w-[1480px] flex-col gap-3 lg:grid lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(400px,1.42fr)] lg:items-center lg:gap-x-5">
          {featurePillars.map((pillar, index) => {
            const Icon = pillar.icon;

            return (
              <div
                key={pillar.title}
                className={`flex min-w-0 items-center gap-2.5 px-1 py-0.5 ${index < featurePillars.length - 1 ? 'xl:border-r xl:border-[#e5d8ca]' : ''}`}
              >
                <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${pillar.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold leading-none text-[#2f241d]">{pillar.title}</p>
                  <p className="mt-1 text-[10px] leading-[1.15] text-[#7b685b]">{pillar.subtitle}</p>
                </div>
              </div>
            );
          })}

          {newsletter}
        </div>
        {professionalCategoryLinks.length > 0 ? (
          <nav
            aria-label={locale === 'zh' ? '專業服務分類' : 'Professional services'}
            className="mx-auto mt-2 flex max-w-[1480px] flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[#e5d8ca] pt-2 text-[11px] text-[#745f52]"
          >
            <span className="font-semibold text-[#2d211b]">{locale === 'zh' ? '找專業服務' : 'Find a professional'}</span>
            {professionalCategoryLinks.map((item) => (
              <Link
                key={item.slug}
                href={withLocale(locale, `/business/category/${item.slug}`)}
                className="inline-flex min-h-9 min-w-9 items-center justify-center transition-colors hover:text-brand-600 sm:min-h-8"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}
        <div className="mx-auto mt-2 flex max-w-[1480px] flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[#e5d8ca] pt-2 text-[11px] font-semibold text-[#745f52]">
          {[...footerLinks, ...publisherLinks].map((item) => (
            <Link
              key={item.href}
              href={withLocale(locale, item.href)}
              className="inline-flex min-h-9 min-w-9 items-center justify-center transition-colors hover:text-brand-600 sm:min-h-8"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
