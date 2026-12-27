import { ArrowRight, ArrowUpRight, Camera, MapPin, Wrench } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';

import { ArizonaSearch } from '@/components/ArizonaSearch';
import { LocalGuideLinks } from '@/components/LocalGuideLinks';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { matchesDirectorySearch, parseDirectorySearch } from '@/lib/directory-search';
import { t } from '@/lib/i18n';
import { getLocalizedCityName, metroCategoryPath } from '@/lib/metro-categories';
import { withLocale } from '@/lib/routing';
import type { SiteProfile } from '@/lib/site-config';
import type { Business, Locale } from '@/lib/types';
import styles from './arizona-home.module.css';

const services = [
  { slug: 'dining', en: 'Dining', zh: '餐廳美食' },
  { slug: 'shopping', en: 'Shopping', zh: '購物零售' },
  { slug: 'medical', en: 'Healthcare', zh: '醫療健康' },
  { slug: 'real-estate', en: 'Real Estate', zh: '房地產' },
  { slug: 'education', en: 'Education', zh: '教育培訓' },
  { slug: 'legal-finance', en: 'Legal & Finance', zh: '法律金融' },
  { slug: 'beauty-wellness', en: 'Wellness', zh: '美容養生' },
  { slug: 'faith-community', en: 'Faith & Culture', zh: '信仰與文化' },
  { slug: 'home-services', en: 'Home Services', zh: '家居服務' },
];

const cityPhotos = [
  { city: 'Phoenix', title: 'Downtown Phoenix Skyline Lights', author: 'Alan Stark', license: '2.0' },
  { city: 'Mesa', title: 'Downtown Mesa Arizona', author: 'Ixnayonthetimmay', license: '3.0', attributionOnly: true },
  { city: 'Chandler', title: 'Chandler AZ downtown', author: 'Ixnayonthetimmay', license: '3.0' },
  { city: 'Tempe', title: 'Tempe town lake bridge 07042006', author: 'Derek Cashman', license: '3.0' },
  { city: 'Tucson', title: 'Pinedo Eli Downtown Tucson', author: 'Eapiwo', license: '4.0' },
  { city: 'Scottsdale', title: 'Downtown Scottsdale', author: 'Parsons Villas', license: '4.0' },
];

function PhotoCredits({ zh }: { zh: boolean }) {
  return (
    <details className={styles.credits}>
      <summary><Camera size={15} aria-hidden="true" />{zh ? '照片來源' : 'Photo credits'}</summary>
      <p>{zh ? '照片取自維基共享資源，已調整尺寸並轉換為 WebP 格式。' : 'City photos via Wikimedia Commons, resized and converted to WebP.'}</p>
      {cityPhotos.map(({ city, title, author, license, attributionOnly }) => (
        <p key={city}>
          <a href={'https://commons.wikimedia.org/wiki/File:' + title.replaceAll(' ', '_') + '.jpg'}>{title}</a>
          {' · '}{author}{' · '}<a href={`https://creativecommons.org/licenses/${attributionOnly ? 'by' : 'by-sa'}/${license}/`}>
            {attributionOnly ? 'CC BY' : 'CC BY-SA'} {license}</a>
        </p>
      ))}
    </details>
  );
}

type HomeProps = {
  locale: Locale;
  site: SiteProfile;
  listings: Business[];
  categories: Set<string>;
  featured: ReactNode;
  news: ReactNode;
  landscape: ReactNode;
};

export function ArizonaHome({ site, locale, listings, categories, featured, news, landscape }: HomeProps) {
  const zh = locale === 'zh';
  const home = site.home;
  const directory = withLocale(locale, '/business');
  const counts = new Map<string, number>();
  for (const { city } of listings) {
    if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
  }
  const cities = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'en')).map(value =>
    ({ value, label: getLocalizedCityName(value, site, locale) })
  );
  const photos = cityPhotos.filter(item => counts.has(item.city));
  const moreCities = cities.filter(({ value }) => !photos.some(item => item.city === value));
  const cityHref = (city: string) => directory + '?' + new URLSearchParams({ city, sort: 'featured' });
  const cityCount = (city: string) => {
    const count = counts.get(city) ?? 0;
    return zh ? `${count} 家商家` : `${count} ${count === 1 ? 'business' : 'businesses'}`;
  };
  const choices = listings.map(({ city, name, slug }) => ({
    city, slug, name: t(name, locale), alias: name.zh && name.zh !== name.en ? (zh ? name.en : name.zh) : undefined,
  }));
  const context = { cityNamesZh: site.directory.cityNamesZh };
  const quickSearches = [
    { en: 'Dim sum', zh: '港式點心', category: 'dining' },
    { en: 'Dentists', zh: '牙醫', category: 'medical' },
    { en: 'Chinese schools', zh: '中文學校', category: 'education' },
    { en: 'Realtors', zh: '房仲', category: 'real-estate' },
  ].filter(entry => {
    if (!categories.has(entry.category)) return false;
    const query = parseDirectorySearch(entry[locale], context);
    return query && listings.some(listing =>
      listing.categorySlug === entry.category && matchesDirectorySearch(listing, query, context));
  });

  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.art}>
          <Image src="/hero/sonoran-sunset.webp" alt="" fill loading="eager" fetchPriority="high"
            sizes="(max-width: 820px) 115vw, 74vw" />
        </div>
        <div className="az-wrap">
          <div className={styles.intro}>
            <p className={styles.kicker} lang={zh ? 'en' : 'zh-Hant'}>{zh ? home.kicker.en : home.kicker.zh}</p>
            <h1 aria-label={t(home.headline, locale)} className={styles.headline}>
              <span>{zh ? '亞利桑那' : 'Your Guide to Arizona’s'}</span>
              {zh ? null : ' '}
              <span>{zh ? '華人社區指南' : 'Chinese Community'}</span>
            </h1>
            <p className={styles.subtitle}>{zh ? home.intro.zh : 'Find businesses by city, service or language.'}</p>
            <ArizonaSearch locale={locale} businesses={choices} cities={cities} />
            {quickSearches.length > 0 && (
              <nav aria-label={zh ? '熱門搜尋' : 'Popular searches'} className={styles.popular}>
                <span>{zh ? '熱門搜尋' : 'Popular'}</span>
                {quickSearches.map(term => (
                  <Link key={term.en} prefetch={false}
                    href={directory + '?' + new URLSearchParams({ q: term[locale], sort: 'featured' })}>
                    {term[locale]}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </div>
      </section>

      {categories.size > 0 && (
        <nav className={styles.services} aria-label={zh ? '優選服務' : 'Trusted Services'}>
          <div className="az-wrap">
            {services.map(item => categories.has(item.slug) ? (
              <Link key={item.slug} href={withLocale(locale, metroCategoryPath(item.slug))} prefetch={false}>
                {item.slug === 'home-services'
                  ? <Wrench className={styles.tool} aria-hidden="true" />
                  : <span data-service={item.slug} className={styles.artwork} aria-hidden="true" />}
                <span>{item[locale]}</span>
                <small lang={zh ? 'en' : 'zh-Hant'}>{zh ? item.en : item.zh}</small>
              </Link>
            ) : null)}
          </div>
        </nav>
      )}

      <div className="az-wrap">
        {cities.length > 0 && (
          <section className={styles.neighborhoods}>
            <div className={styles.heading}>
              <h2>{zh ? '按社區探索' : 'Explore by Neighborhood'}<small lang={zh ? 'en' : 'zh-Hant'}>{zh ? 'Explore by Neighborhood' : '按社區探索'}</small></h2>
              <Link href={directory}>{zh ? '依城市瀏覽' : 'Browse by city'}<ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
            <div className={styles.cities}>
              {photos.map(({ city }) => (
                <Link key={city} href={cityHref(city)} prefetch={false}>
                  <Image src={'/home-neighborhood/' + city.toLowerCase() + '-az.webp'} fill unoptimized alt="" />
                  <div>
                    <h3>{getLocalizedCityName(city, site, locale)}</h3>
                    <span>
                      <b lang={zh ? 'en' : 'zh-Hant'}>{getLocalizedCityName(city, site, zh ? 'en' : 'zh')}</b>
                      {cityCount(city)}
                    </span>
                  </div>
                  <ArrowUpRight size={21} aria-hidden="true" />
                </Link>
              ))}
            </div>
            {moreCities.length > 0 && (
              <nav aria-label={zh ? '更多城市' : 'More cities'} className={styles.otherCities}>
                {moreCities.map(({ value, label }) => (
                  <Link key={value} href={cityHref(value)} prefetch={false}>
                    <span>{label}</span>
                    <small>{cityCount(value)}</small>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                ))}
              </nav>
            )}
          </section>
        )}

        {featured && (
          <section className={styles.businesses}>
            <div className={styles.heading}>
              <h2>{zh ? '精選商家' : 'Featured Businesses'}<small lang={zh ? 'en' : 'zh-Hant'}>{zh ? 'Featured Businesses' : '精選商家'}</small></h2>
              <Link href={directory}>{zh ? '查看全部商家' : 'All businesses'}<ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
            <div className={styles.featured}>{featured}</div>
          </section>
        )}

        {news}
        <section className={styles.guides}>
          <div className={styles.heading}>
            <h2>{zh ? '生活指南' : 'Local Guides'}<small lang={zh ? 'en' : 'zh-Hant'}>{zh ? 'Local Guides' : '生活指南'}</small></h2>
            <Link href={withLocale(locale, '/community')}>{zh ? '社區活動' : 'Community'}<ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <LocalGuideLinks locale={locale} />
          <Link href={withLocale(locale, '/relocation-guide')} className={styles.relocation}>
            <div>
              <h3>{t(home.newcomerTitle, locale)}</h3>
              <p>{t(home.newcomerBody, locale)}</p>
              <strong>{zh ? '查看搬家指南' : 'Explore Relocation Guide'} <ArrowRight size={18} aria-hidden="true" /></strong>
            </div>
            {landscape}
          </Link>
        </section>

        <div className={styles.info}>
          <p><MapPin size={16} aria-hidden="true" />
            {zh ? '收錄商家' : 'Listed businesses'} · {listings.length.toLocaleString(zh ? 'zh-TW' : 'en-US')}
          </p>
          {!isReadOnlyDirectory() && !isPublicIntakeOnly() &&
            <Link href={withLocale(locale, '/add-business')}>{zh ? <>業主可<wbr />免費<wbr />認領</> : 'Owners can claim free'}</Link>}
          <p>{zh ? <>每頁<wbr />都能<wbr />切換<wbr />中英文</> : 'Switch languages on any page'}</p>
          <PhotoCredits zh={zh} />
        </div>
      </div>
    </div>
  );
}
