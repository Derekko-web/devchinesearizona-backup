import { ArrowLeft, ArrowRight, ArrowUpRight, MessageCircle, Navigation, Phone, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { CopySearchLink } from '@/components/CopySearchLink';
import { LocalGuideLinks } from '@/components/LocalGuideLinks';
import { TrackedLink } from '@/components/TrackedLink';
import { stopNotes } from '@/data/guides/essential-stops';
import { essentialsPath, localEssentialsGuide as guide, quickStops, stopIds } from '@/data/guides/local-essentials';
import { getBusinessDirectionsUrl } from '@/lib/business-display';
import { getDirectoryBusinesses } from '@/lib/directory';
import { formatDate, t } from '@/lib/i18n';
import { phoneHref } from '@/lib/phone';
import { withLocale } from '@/lib/routing';
import { defaultSiteProfile } from '@/lib/site-config';
import type { Business, Locale } from '@/lib/types';
import { buildDirectoryHref } from '@/views/site-page-shared';

const questions = {
  dentists: { en: 'Can I see a dentist who speaks Mandarin at this office? Are you taking new patients?', zh: '請問這間分院有會說國語的牙醫嗎？目前有收新病人嗎？' },
  schools: { en: 'My child understands some Mandarin but can’t read Chinese yet. Which class would fit?', zh: '孩子聽得懂一些國語，還不會認字，適合從哪一班開始？' },
  mekong: { en: 'Is dim sum still available? Does the filling contain shrimp or pork?', zh: '現在還有供應點心嗎？請問內餡有蝦或豬肉嗎？' },
};

function matchesStop(item: Business) {
  const note = stopNotes[item.slug];
  return note && item.status === 'live' && item.city === note.city && item.categorySlug === note.category &&
    (!note.street || note.street.test(item.address ?? '')) &&
    (note.category !== 'medical' || (item.languages.includes('Mandarin') && item.profession === 'dentist'));
}

function StopListing({ item, locale }: { item: Business; locale: Locale }) {
  const note = stopNotes[item.slug];
  const phone = phoneHref(item.phone);
  const directions = getBusinessDirectionsUrl(item);
  const name = t(item.name, locale);
  const heading = `stop-${item.slug}`;
  const action = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#ddcab6] bg-white px-3 text-sm font-semibold text-[#554033] transition-colors hover:border-brand-600 hover:text-brand-700';
  return (
    <article aria-labelledby={heading} data-contact-business={item.slug} className="flex min-w-0 flex-col gap-3 bg-[#fffdf9] px-5 py-5 sm:px-6 sm:py-6">
      <p className="text-sm font-semibold text-brand-700">{t(note.headline, locale)}</p>
      <h3 id={heading} className="text-xl font-semibold leading-snug tracking-tight text-[#39251d]">
        <TrackedLink href={withLocale(locale, `/business/${item.slug}`)} eventType="directory_click" className="underline-offset-4 hover:underline">
          {name}<ArrowUpRight aria-hidden="true" className="ml-1 inline size-5 text-brand-700" />
        </TrackedLink>
      </h3>
      {item.address ? <p className="text-sm leading-5 text-[#745844]">{item.address}</p> : null}
      <p className="text-[15px] leading-6 text-[#554134]">{t(note.note, locale)}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {phone ? (
          <a href={phone} aria-describedby={heading} data-contact-action="call" className={action}>
            <Phone className="size-4" aria-hidden="true" />{item.phone}
          </a>
        ) : null}
        {directions ? (
          <a href={directions} aria-describedby={heading} data-contact-action="directions" target="_blank" rel="noreferrer" className={action}>
            <Navigation className="size-4" aria-hidden="true" />{locale === 'zh' ? '路線' : 'Directions'}
          </a>
        ) : null}
        <a
          href={note.url}
          target="_blank"
          rel="noreferrer"
          aria-describedby={heading}
          data-contact-action={item.website && (note.category === 'medical' || note.category === 'education') ? 'website' : undefined}
          className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-brand-700 underline underline-offset-4"
        >
          {t(note.source, locale)}<ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export async function LocalEssentials({ locale }: { locale: Locale }) {
  // Share the public read with the navigation. A hidden or moved place is
  // removed from the article, including the specific tip and source link.
  const businesses = await getDirectoryBusinesses({}, { site: defaultSiteProfile, limit: 1000 });
  const publicItems = new Map(businesses.filter(matchesStop).map((item) => [item.slug, item]));
  const zh = locale === 'zh';
  return (
    <article className="bg-[#fcf8f1] text-[#302018]">
      <header id="essentials" className="mx-auto grid max-w-6xl scroll-mt-24 gap-6 px-5 pb-6 pt-5 sm:px-8 sm:py-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <Link href={withLocale(locale, '/relocation-guide')} className="inline-flex min-h-10 items-center gap-2 font-semibold text-brand-700 hover:underline">
              <ArrowLeft className="size-4" aria-hidden="true" />{zh ? '搬家指南' : 'Relocation guide'}
            </Link>
            <span className="text-[#735b4b]">{zh ? '查核日期 ' : 'Checked '}<time dateTime={guide.updatedAt}>{formatDate(guide.updatedAt, locale)}</time></span>
          </div>
          <h1 className="text-balance text-[clamp(2.35rem,5.1vw,4.2rem)] font-bold leading-[1.04] tracking-[-0.03em] [font-family:var(--font-display)]">
            {t(guide.title, locale)}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-[#6a5040]">{t(guide.excerpt, locale)}</p>
        </div>
        <Image src={guide.heroImage} width={660} height={292} alt="" unoptimized priority className="hidden w-full mix-blend-multiply lg:block" />
      </header>
      <div className="border-y border-[#e6d6c5] bg-[#fffaf2] py-2">
        <div className="mx-auto max-w-6xl sm:px-5"><LocalGuideLinks locale={locale} inGuide /></div>
      </div>
      <div className="mx-auto max-w-6xl divide-y divide-[#d7c2ac] px-4 pb-8 sm:px-8">
        {stopIds.map((id, index) => {
          const stop = quickStops[id];
          const more = 'more' in stop && stop.more;
          const listings = stop.listings.map((slug) => publicItems.get(slug)).filter((item): item is Business => Boolean(item));
          const search = buildDirectoryHref(locale, { q: t(stop.search, locale), city: id === 'dentists' ? 'Phoenix' : undefined });
          return (
            <section id={id} key={id} aria-labelledby={`heading-${id}`} className="scroll-mt-24 py-5 sm:py-10">
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
                <span className="font-semibold tracking-wide text-brand-700">0{index + 1}　{t(stop.city, locale)}</span>
                <CopySearchLink locale={locale} href={withLocale(locale, `${essentialsPath}#${id}`)} copyLabel={zh ? '複製本節連結' : 'Copy section link'} />
              </div>
              <h2 id={`heading-${id}`} className="text-balance text-[clamp(1.95rem,4vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.025em] [font-family:var(--font-display)]">{t(stop.title, locale)}</h2>
              <p className="mt-3 max-w-3xl text-base leading-7 text-[#674f40]">{t(guide.body[index], locale)}</p>
              {listings.length ? (
                <div className={`mt-5 grid gap-px overflow-hidden rounded-2xl border border-[#e2cdb8] bg-[#e2cdb8] ${listings.length === 3 ? 'lg:grid-cols-3' : listings.length === 2 ? 'md:grid-cols-2' : ''}`}>
                  {listings.map((item) => <StopListing key={item.slug} item={item} locale={locale} />)}
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#745844]">{zh ? '目前沒有可顯示的推薦地點，請查看最新搜尋結果。' : 'No current stops to show. Check the latest directory results below.'}</p>
              )}
              <div className="mt-5 flex gap-3 rounded-xl bg-[#f4eadc] p-4 sm:gap-4 sm:px-6">
                <MessageCircle className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
                <div>
                  <p className="mb-1 text-sm font-semibold text-[#754329]">{zh ? '可以這樣問' : 'What to ask'}</p>
                  <p lang="en" className="leading-6">{questions[id].en}</p>
                  <p lang="zh-Hant" className="mt-1 leading-7 text-[#614936]">{questions[id].zh}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm font-semibold text-brand-700">
                <TrackedLink href={search} eventType="directory_click" className="inline-flex min-h-11 items-center gap-2 hover:underline">
                  <Search className="size-4" aria-hidden="true" />
                  {zh ? '查看所有相關商家' : 'See all matching listings'}
                </TrackedLink>
                {more ? (
                  <TrackedLink href={withLocale(locale, more)} eventType="guide_click" className="inline-flex min-h-11 items-center gap-2 hover:underline">
                    {id === 'schools' ? (zh ? '如何為孩子選中文班' : 'How to choose a class') : (zh ? '如何預約看診' : 'How to arrange a visit')}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </TrackedLink>
                ) : null}
                {id === 'dentists' ? (
                  <a className="inline-flex min-h-11 items-center gap-1 hover:underline" href={guide.officialResources[0].url} rel="noreferrer" target="_blank">
                    {t(guide.officialResources[0].label, locale)}<ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                ) : null}
                <a href="#essentials" className="inline-flex min-h-11 items-center text-[#795e4a] hover:underline sm:ml-auto">{zh ? '回到頁首' : 'Back to top'} ↑</a>
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}
