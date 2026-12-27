import { ArrowRight, CalendarDays, Clock3, ExternalLink } from 'lucide-react';

import { formatDate, formatReadTime, guideSectionLabel, t } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import type { Guide, Locale } from '@/lib/types';
import { TrackedLink } from '@/components/TrackedLink';

type GuideCardProps = {
  guide: Guide;
  locale: Locale;
};

export function GuideCard({ guide, locale }: GuideCardProps) {
  return (
    <article className="border-l-[3px] border-brand-600 pl-5 sm:pl-7">
      <p className="text-sm font-semibold text-brand-600">
        {locale === 'zh' ? '精選指南' : 'Featured guide'} · {guideSectionLabel(guide.section, locale)}
      </p>
      <h3 className="mt-3 text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-3xl [font-family:var(--az-serif,var(--font-display))]">
        <TrackedLink
          href={withLocale(locale, `/relocation-guide/${guide.slug}`)}
          eventType="guide_click"
          className="group transition-colors hover:text-brand-600"
        >
          {t(guide.title, locale)}
          <ArrowRight className="ml-2 inline size-5 text-brand-600 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
        </TrackedLink>
      </h3>
      <p className="mt-3 max-w-[66ch] leading-7 text-[#5e5750]">{t(guide.excerpt, locale)}</p>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#615951]">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="size-4" aria-hidden="true" />
          {formatReadTime(guide.readTime, locale)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4" aria-hidden="true" />
          {formatDate(guide.updatedAt, locale)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ExternalLink className="size-4" aria-hidden="true" />
          {guide.officialResources.length}
          {locale === 'zh' ? ' 個官方連結' : ' official links'}
        </span>
      </div>
    </article>
  );
}
