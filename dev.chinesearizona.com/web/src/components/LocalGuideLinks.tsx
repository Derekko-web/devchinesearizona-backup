import { ArrowRight, BookOpenText, Soup } from 'lucide-react';

import { TrackedLink } from '@/components/TrackedLink';
import { essentialsPath, quickStops, stopIds, type StopId } from '@/data/guides/local-essentials';
import { t } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import type { Business, Locale } from '@/lib/types';

function StopIcon({ id }: { id: StopId }) {
  const style = 'size-6 shrink-0 text-brand-700 sm:size-7';
  if (id === 'schools') return <BookOpenText className={style} strokeWidth={1.6} aria-hidden="true" />;
  if (id === 'mekong') return <Soup className={style} strokeWidth={1.6} aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className={style}>
      <path d="M12 4C9 2 5 1.7 3.7 5.5c-1.2 3.3 1.3 5.4 1.7 8.8.6 4.4 2.1 7.4 3.6 7.1 1.6-.3 1-7.6 3-7.6s1.4 7.3 3 7.6c1.5.3 3-2.7 3.6-7.1.4-3.4 2.9-5.5 1.7-8.8C19 .9 14.7 2.3 12 4Zm0 0 2.5 1.4" />
    </svg>
  );
}

export function LocalGuideLinks({ locale, inGuide = false }: { locale: Locale; inGuide?: boolean }) {
  return (
    <nav aria-label={locale === 'zh' ? '生活指南' : 'Local guides'} className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-[#e0cdb8]">
      {stopIds.map((id) => {
        const stop = quickStops[id];
        const content = (
          <>
            <StopIcon id={id} />
            <span className="flex max-w-[12ch] flex-col items-center gap-0.5 text-balance sm:max-w-none sm:items-start">
              <span className="text-[13px] font-semibold leading-[1.35] sm:text-base">{t(stop.label, locale)}</span>
              <span className="hidden text-xs text-[#735c4b] sm:inline">{t(stop.city, locale)}</span>
            </span>
            <ArrowRight className="ml-auto hidden size-4 text-brand-700 lg:block" aria-hidden="true" />
          </>
        );
        const style = 'flex flex-col items-center justify-start gap-2 px-1 py-2 text-center text-[#37241c] hover:bg-[#f9ecdc] hover:text-brand-700 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left lg:px-8';
        return inGuide ? (
          <a key={id} className={style} href={`#${id}`}>{content}</a>
        ) : (
          <TrackedLink key={id} eventType="guide_click" className={style} href={withLocale(locale, `${essentialsPath}#${id}`)}>
            {content}
          </TrackedLink>
        );
      })}
    </nav>
  );
}

// Contextual prompts never change search order and never link to a specific
// listing. Show one only when a reviewed stop is among the actual results.
export function GuideSuggestion({ locale, listings, section }: {
  locale: Locale;
  listings?: Pick<Business, 'slug'>[];
  section?: StopId;
}) {
  const id = section ?? stopIds.find((key) => listings?.some((item) => quickStops[key].listings.includes(item.slug)));
  if (!id) return null;
  return (
    <TrackedLink
      href={withLocale(locale, `${essentialsPath}#${id}`)}
      eventType="guide_click"
      className="flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
    >
      <BookOpenText className="size-4 shrink-0" aria-hidden="true" />
      {t(quickStops[id].title, locale)}
      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </TrackedLink>
  );
}
