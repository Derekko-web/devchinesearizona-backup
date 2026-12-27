import { ArrowLeft, CalendarDays, ExternalLink, MapPin, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { BusinessCard } from '@/components/BusinessCard';
import { ReportIssueForm } from '@/components/forms/ReportIssueForm';
import {
  getEventBySlug,
  getUpcomingEvents,
  isPastEvent,
  getProfileBySlug,
  getCommunityPostBySlug,
  shouldNoIndexCommunityPost,
} from '@/lib/content';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { getDirectoryBusinessBySlug } from '@/lib/directory';
import { formatDate, formatDateTime, t } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import { JsonLd } from '@/lib/schema';
import { liveEventLinks } from '@/lib/event-dates';
import { resolveAbsoluteAssetUrl } from '@/lib/seo';
import type { Business, CommunityPostType, Locale } from '@/lib/types';
import { sectionContainer } from '@/views/site-page-shared';
import styles from './reader.module.css';

export async function EventDetailPageView({ locale, slug }: { locale: Locale; slug: string }) {
  const event = getEventBySlug(slug);
  if (!event) {
    return null;
  }

  const now = new Date();
  const past = isPastEvent(event, now);
  const links = liveEventLinks(event, now);
  const relatedBusinesses = (
    await Promise.all(event.relatedBusinessSlugs.map((relatedSlug) => getDirectoryBusinessBySlug(relatedSlug)))
  ).filter((business): business is Business => Boolean(business));
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: t(event.title, locale),
    description: t(event.excerpt, locale),
    startDate: event.startDate,
    ...(event.endDate ? { endDate: event.endDate } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    image: [resolveAbsoluteAssetUrl(event.heroImage)],
    location: {
      '@type': 'Place',
      name: event.venueName,
      address: {
        '@type': 'PostalAddress',
        streetAddress: event.address,
        addressLocality: event.city,
        addressRegion: 'AZ',
        addressCountry: 'US',
      },
    },
    organizer: {
      '@type': 'Organization',
      name: event.organizer,
    },
  };

  const zh = locale === 'zh';
  const otherEvents = getUpcomingEvents(now).filter((other) => other.slug !== slug).slice(0, 3);
  return (
    <div className={styles.page}>
      {!past ? <JsonLd data={jsonLd} /> : null}
      <article className={styles.wrap}>
        <div className="pt-4 sm:pt-7">
          <Link href={withLocale(locale, '/community#events')} className={styles.link}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {zh ? '社區活動' : 'Community events'}
          </Link>
        </div>
        {/* Several event records share a general festival image. Lead with the actual date and venue. */}
        <div className="grid items-start justify-between gap-7 pt-4 pb-10 md:grid-cols-[minmax(0,43rem)_minmax(18rem,32%)] md:gap-x-12 md:pt-8 md:pb-14">
          <header>
            {past ? (
              <p className="mb-4 font-semibold text-amber-800">
                {zh ? '此活動已結束，以下為存檔資料。' : 'This event has ended. This page is an archive.'}
              </p>
            ) : null}
            <p className="mb-3 text-sm font-semibold text-brand-600">{event.organizer}</p>
            <h1 className={styles.articleTitle}>{t(event.title, locale)}</h1>
          </header>
          <aside className="flex min-w-0 flex-col gap-4 rounded-2xl bg-[var(--az-jade-soft)] p-5 sm:p-7 md:col-start-2 md:row-span-2 md:row-start-1">
            <h2 className="text-lg font-semibold text-[var(--az-jade)]">{zh ? '活動資訊' : 'Event details'}</h2>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 size-5 shrink-0 text-[var(--az-jade)]" aria-hidden="true" />
                <span>
                  <time dateTime={event.startDate}>{formatDateTime(event.startDate, locale)}</time>
                  {event.endDate ? (
                    <span className="mt-1 block text-[0.9375rem] text-[#54514d]">
                      {zh ? '至 ' : 'Until '}<time dateTime={event.endDate}>{formatDateTime(event.endDate, locale)}</time>
                    </span>
                  ) : null}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-[var(--az-jade)]" aria-hidden="true" />
                <span>
                  {event.venueName}
                  <span className="mt-1 block text-[0.9375rem] text-[#54514d]">{event.address}</span>
                </span>
              </li>
            </ul>
            {!past && event.ticketOptions && !links.length ? (
              <p className="font-semibold">{zh ? '預訂已截止。' : 'Advance reservations have closed.'}</p>
            ) : null}
            {links.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className={styles.button}>
                {event.ticketOptions ? t(link.label, locale) : zh ? '查看官方活動頁' : 'Open official event page'}
                <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </aside>
          <div>
            <p className="text-lg leading-8">{t(event.excerpt, locale)}</p>
            {event.description.map((paragraph, index) => (
              <p key={`${event.slug}-${index}`} className="mt-4 leading-8 text-[#49433d]">
                {t(paragraph, locale)}
              </p>
            ))}
            <p className="mt-6 border-t border-[var(--az-line)] pt-4 text-[0.9375rem] leading-6 text-[#5e5750]">{t(event.languageNote, locale)}</p>
          </div>
        </div>
        {otherEvents.length > 0 ? (
          <section className={styles.divider}>
            <h2 className={styles.heading}>{zh ? '其他近期活動' : 'More upcoming events'}</h2>
            <div className="mt-6 grid gap-x-8 md:grid-cols-3">
              {otherEvents.map((other) => (
                <Link key={other.slug} href={withLocale(locale, `/community/events/${other.slug}`)}
                  className="border-t border-[var(--az-line)] py-5 hover:text-[var(--az-jade)]">
                  <span className="mb-1 block text-sm font-medium text-brand-600">
                    {formatDate(other.startDate, locale)} · {other.city}
                  </span>
                  <span className="block text-balance font-semibold">{t(other.title, locale)}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        {relatedBusinesses.length > 0 ? (
          <section className={styles.divider}>
            <h2 className={styles.heading}>{zh ? '相關商家' : 'Related businesses'}</h2>
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {relatedBusinesses.map((business) => (
                <BusinessCard key={business.id} business={business} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </div>
  );
}

export function CommunityPostDetailPageView({
  locale,
  type,
  slug,
}: {
  locale: Locale;
  type: CommunityPostType;
  slug: string;
}) {
  const post = getCommunityPostBySlug(type, slug);
  if (!post) {
    return null;
  }

  const author = getProfileBySlug(post.authorSlug);
  const noindex = shouldNoIndexCommunityPost(post);

  return sectionContainer(
    <div className="space-y-8 py-12">
      <article className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {type === 'classified'
                ? locale === 'zh'
                  ? '分類資訊'
                  : 'Classified'
                : locale === 'zh'
                  ? '社群看板'
                  : 'Community Board'}
            </span>
            {noindex ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                <ShieldAlert className="h-3.5 w-3.5" />
                {locale === 'zh' ? '未建立信任，暫不收錄搜尋' : 'Untrusted content, temporarily noindex'}
              </span>
            ) : null}
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">{t(post.title, locale)}</h1>
          <p className="max-w-3xl text-base leading-7 text-slate-600">{t(post.excerpt, locale)}</p>
          <div className="flex flex-wrap gap-4 text-sm text-slate-500">
            <span>{formatDate(post.updatedAt, locale)}</span>
            <span>{post.city}</span>
            {post.price ? <span>{post.price}</span> : null}
          </div>
          <div className="space-y-4 pt-4">
            {post.body.map((paragraph, index) => (
              <p key={`${post.slug}-${index}`} className="text-base leading-8 text-slate-700">
                {t(paragraph, locale)}
              </p>
            ))}
            {post.linkUrl ? (
              <a
                href={post.linkUrl}
                target="_blank"
                rel="ugc nofollow noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-4 w-4" />
                {locale === 'zh' ? '開啟外部連結（ugc / nofollow）' : 'Open external link (ugc / nofollow)'}
              </a>
            ) : null}
          </div>
        </div>
      </article>

      <div className={isPublicIntakeOnly() ? undefined : "grid gap-6 lg:grid-cols-[0.9fr,1.1fr]"}>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            {locale === 'zh' ? '作者資訊' : 'Author'}
          </h2>
          {author ? (
            <div className="mt-4 space-y-3">
              <p className="font-semibold text-brand-700">
                <span lang="en">{author.name}</span> · <span lang="zh">{author.nameZh}</span>
              </p>
              <p className="text-sm text-slate-600">{t(author.bio, locale)}</p>
            </div>
          ) : null}
        </div>

        {!isPublicIntakeOnly() && <ReportIssueForm entitySlug={post.slug} locale={locale} />}
      </div>
    </div>
  );
}
