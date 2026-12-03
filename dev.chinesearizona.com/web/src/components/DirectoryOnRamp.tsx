import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { BusinessCard } from '@/components/BusinessCard';
import { getBusinessCategories } from '@/lib/content';
import type { DirectoryOnRampData } from '@/lib/directory-onramp';
import { t } from '@/lib/i18n';
import { getLocalizedCityName, getMetroCategoryHeading, getMetroLabel, metroCategoryPath } from '@/lib/metro-categories';
import { withLocale } from '@/lib/routing';
import type { SiteProfile } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

// The one block on Hidden Arizona and news pages that leads into the business
// directory (#645). Plain words only: no "Featured" (that badge is editorial),
// no "nearby" unless the city is real, and cards keep the Sponsored label
// exactly as the directory shows it.
export function DirectoryOnRamp({
  data,
  locale,
  site,
}: {
  data: DirectoryOnRampData | null;
  locale: Locale;
  site: SiteProfile;
}) {
  if (!data) {
    return null;
  }

  const zh = locale === 'zh';
  const linkClassName =
    'inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-900';

  if (data.kind === 'listings') {
    const cityLabel = getLocalizedCityName(data.city, site, locale);
    const placeLabel = data.scope === 'metro' && data.metroLabel ? t(data.metroLabel, locale) : cityLabel;
    const directoryHref = data.directoryCity
      ? withLocale(locale, `/business?city=${encodeURIComponent(data.directoryCity)}`)
      : withLocale(locale, '/business');
    const directoryLabel = data.directoryCity ? getLocalizedCityName(data.directoryCity, site, locale) : placeLabel;

    return (
      <section
        aria-labelledby="directory-onramp-title"
        data-testid="directory-onramp"
        className="space-y-4 rounded-[1.5rem] border border-[#e3d3c2] bg-[#fbf6ef] p-4 sm:p-6"
      >
        <div>
          <h2 id="directory-onramp-title" className="text-xl font-semibold tracking-tight text-[#261b15]">
            {zh ? `${placeLabel}的商家` : `Businesses in ${placeLabel}`}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#6d5a4c]">
            {zh
              ? '來自我們的商家目錄，點進去看聯絡方式。'
              : 'From our business directory. Tap one for contact details.'}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {data.listings.map((business) => (
            <BusinessCard
              key={business.id}
              business={business}
              locale={locale}
              cityLabel={getLocalizedCityName(business.city, site, locale)}
              stateLabel={site.stateCode || site.stateRegion}
            />
          ))}
        </div>
        <Link href={directoryHref} className={linkClassName}>
          {zh ? `查看${directoryLabel}的所有商家` : `See all businesses in ${directoryLabel}`}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const categories = getBusinessCategories();
  const sections = data.categorySlugs
    .map((slug) => categories.find((category) => category.slug === slug))
    .filter((category): category is NonNullable<typeof category> => Boolean(category));
  const metroLabel = getMetroLabel(site, locale);

  return (
    <section
      aria-labelledby="directory-onramp-title"
      data-testid="directory-onramp"
      className="space-y-4 rounded-[1.5rem] border border-[#e3d3c2] bg-[#fbf6ef] p-4 sm:p-6"
    >
      <div>
        <h2 id="directory-onramp-title" className="text-xl font-semibold tracking-tight text-[#261b15]">
          {zh ? '在商家目錄找餐廳、超市與專業服務' : 'Find restaurants, markets and professionals'}
        </h2>
        <p className="mt-1 text-sm leading-6 text-[#6d5a4c]">
          {zh
            ? `${metroLabel}的商家目錄，依分類瀏覽。`
            : `Browse listings across ${metroLabel} by section.`}
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {sections.map((category) => (
          <li key={category.slug}>
            <Link
              href={withLocale(locale, metroCategoryPath(category.slug))}
              className="flex items-center justify-between gap-3 rounded-[14px] border border-[#e3d3c2] bg-white px-4 py-3 text-sm font-semibold text-[#3a2a21] transition-colors hover:border-brand-200 hover:text-brand-800"
            >
              {getMetroCategoryHeading(category, locale)}
              <ChevronRight className="h-4 w-4 shrink-0 text-[#a08876]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={withLocale(locale, '/business')} className={linkClassName}>
        {zh ? '查看所有商家' : 'See all businesses'}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
