import { Globe2, MessageCircle, Phone, Route } from 'lucide-react';
import Link from 'next/link';

import { notificationStatus } from '@/lib/inquiry-notifications';
import type { BusinessInquirySummary, BusinessLeadCounts } from '@/lib/business-leads';
import { withLocale } from '@/lib/routing';
import type { Locale, LocalizedText } from '@/lib/types';

function pick(text: LocalizedText, locale: Locale) {
  return locale === 'zh' && text.zh ? text.zh : text.en;
}

export function callHeadline(callClicks: number, locale: Locale): string {
  if (locale === 'zh') return `本月記錄了 ${callClicks} 次撥號點擊`;
  return `${callClicks} ${callClicks === 1 ? 'tap' : 'taps'} on Call this month`;
}

function countingNote(locale: Locale) {
  return locale === 'zh'
    ? '每個商家、按鈕和網路位址每天計一次，依亞利桑那時間計算。點擊僅代表意願，無法確認通話或到店。詢價以收件匣存檔為準。'
    : 'Each button counts once per listing and network address per Arizona day. Taps show intent only. Completed calls and visits are unknown. Inquiries count messages saved in the inbox.';
}

function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Phoenix',
  }).format(new Date(value));
}

function CountChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
      <span className="text-slate-500">{icon}</span>
      <span className="font-mono text-lg font-semibold text-slate-950">{value}</span>
      <span className="text-xs text-slate-500">{label}</span>
    </div>
  );
}

function countLabels(locale: Locale) {
  return locale === 'zh'
    ? { call: '撥打電話', website: '前往網站', directions: '查看路線', inquiries: '詢價' }
    : { call: 'Call', website: 'Website', directions: 'Directions', inquiries: 'Inquiries' };
}

const emptyCounts = { callClicks: 0, websiteClicks: 0, directionsClicks: 0, inquiries: 0 };

export function hasLeads(counts?: BusinessLeadCounts): boolean {
  return Boolean(
    counts && counts.callClicks + counts.websiteClicks + counts.directionsClicks + counts.inquiries > 0
  );
}

// One listing's counts this month, on the owner dashboard (#631). Nothing is
// drawn until there is something to count; the dashboard says so once.
export function ListingLeadCounts({ counts, locale }: { counts?: BusinessLeadCounts; locale: Locale }) {
  if (!counts || !hasLeads(counts)) {
    return null;
  }

  const labels = countLabels(locale);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4" data-testid="listing-lead-counts">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
        {locale === 'zh' ? '本月點擊與詢價' : 'Taps and inquiries this month'}
      </p>
      <p className="mt-1 text-sm font-semibold text-brand-800">{callHeadline(counts.callClicks, locale)}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <CountChip icon={<Phone className="h-4 w-4" />} label={labels.call} value={counts.callClicks} />
        <CountChip icon={<Globe2 className="h-4 w-4" />} label={labels.website} value={counts.websiteClicks} />
        <CountChip icon={<Route className="h-4 w-4" />} label={labels.directions} value={counts.directionsClicks} />
        <CountChip icon={<MessageCircle className="h-4 w-4" />} label={labels.inquiries} value={counts.inquiries} />
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        {countingNote(locale)}
      </p>
    </div>
  );
}

export function InquiryList({
  inquiries,
  locale,
  showBusiness,
  showDelivery = false,
}: {
  inquiries: BusinessInquirySummary[];
  locale: Locale;
  showBusiness: boolean;
  showDelivery?: boolean;
}) {
  return (
    <ul className="mt-3 space-y-3">
      {inquiries.map((inquiry) => (
        <li key={inquiry.id} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-950">
              {inquiry.name}
              <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                {inquiry.inquiryType === 'quote'
                  ? locale === 'zh'
                    ? '報價'
                    : 'Quote'
                  : locale === 'zh'
                    ? '提問'
                    : 'Question'}
              </span>
            </p>
            <time dateTime={inquiry.createdAt} className="text-xs text-slate-500">
              {formatDate(inquiry.createdAt, locale)}
            </time>
          </div>
          {showBusiness && inquiry.business ? (
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
              <Link href={withLocale(locale, `/business/${inquiry.business.slug}`)} className="hover:underline">
                {pick(inquiry.business.name, locale)}
              </Link>
            </p>
          ) : null}
          <p className="mt-1 text-slate-600">
            <a href={`mailto:${inquiry.email}`} className="hover:text-brand-800 hover:underline">
              {inquiry.email}
            </a>
            {inquiry.phone ? <span className="ml-3">{inquiry.phone}</span> : null}
          </p>
          <p className="mt-2 whitespace-pre-line leading-6 text-slate-700">{inquiry.message}</p>
          {showDelivery ? <DeliveryNote inquiry={inquiry} locale={locale} /> : null}
        </li>
      ))}
    </ul>
  );
}

function DeliveryNote({ inquiry, locale }: { inquiry: BusinessInquirySummary; locale: Locale }) {
  if (inquiry.notifiedTo) {
    const target =
      inquiry.notifiedTo === 'owner' ? (locale === 'zh' ? '商家' : 'owner') : locale === 'zh' ? '管理員' : 'admin';
    return (
      <p className="mt-2 text-xs font-semibold text-emerald-700">
        {locale === 'zh' ? `已提交寄給${target}的通知` : `Email provider accepted the ${target} notification`}
      </p>
    );
  }

  return (
    <p className="mt-2 text-xs font-semibold text-amber-700">
      {locale === 'zh' ? '請確認是否要轉交商家。' : 'Check whether the business needs a copy.'}
      <span className="ml-1">{notificationStatus(inquiry.notifyError, locale)}</span>
    </p>
  );
}

export function AdminLeadOverview({
  counts,
  inquiries,
  locale,
}: {
  counts: BusinessLeadCounts[] | null;
  inquiries: BusinessInquirySummary[] | null;
  locale: Locale;
}) {
  const labels = countLabels(locale);
  const totals = (counts ?? []).reduce(
    (sum, row) => ({
      callClicks: sum.callClicks + row.callClicks,
      websiteClicks: sum.websiteClicks + row.websiteClicks,
      directionsClicks: sum.directionsClicks + row.directionsClicks,
      inquiries: sum.inquiries + row.inquiries,
    }),
    emptyCounts
  );

  return (
    <section id="admin-leads" className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">{locale === 'zh' ? '本月商家點擊與詢價' : 'Listing taps and inquiries this month'}</h2>
        <p className="max-w-3xl text-sm leading-6 text-slate-600">
          {countingNote(locale)}{' '}
          {locale === 'zh' ? '合計僅包括下列商家（最多 100 家）。' : 'Totals cover the listings shown below, up to 100.'}
        </p>
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.1fr,0.9fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {counts ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <CountChip icon={<Phone className="h-4 w-4" />} label={labels.call} value={totals.callClicks} />
            <CountChip icon={<Globe2 className="h-4 w-4" />} label={labels.website} value={totals.websiteClicks} />
            <CountChip icon={<Route className="h-4 w-4" />} label={labels.directions} value={totals.directionsClicks} />
            <CountChip icon={<MessageCircle className="h-4 w-4" />} label={labels.inquiries} value={totals.inquiries} />
          </div> : null}
          {!counts ? (
            <p role="status">{locale === 'zh' ? '目前無法載入點擊和詢價統計。' : 'Tap and inquiry counts are unavailable.'}</p>
          ) : counts.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">
              {locale === 'zh' ? '本月還沒有點擊或詢價。' : 'No clicks or inquiries yet this month.'}
            </p>
          ) : (
            <div className="mt-5 max-h-[36rem] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">{locale === 'zh' ? '商家' : 'Listing'}</th>
                    <th className="px-2 py-2 text-right font-semibold">{labels.call}</th>
                    <th className="px-2 py-2 text-right font-semibold">{labels.website}</th>
                    <th className="px-2 py-2 text-right font-semibold">{labels.directions}</th>
                    <th className="py-2 pl-2 text-right font-semibold">{labels.inquiries}</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.map((row) => (
                    <tr key={row.businessId} className="border-t border-slate-100">
                      <td className="py-2 pr-3">
                        <Link
                          href={withLocale(locale, `/business/${row.slug}`)}
                          className="font-semibold text-slate-900 hover:text-brand-800 hover:underline"
                        >
                          {pick(row.name, locale)}
                        </Link>
                        {!row.claimed ? (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                            {locale === 'zh' ? '未認領' : 'Unclaimed'}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{row.callClicks}</td>
                      <td className="px-2 py-2 text-right font-mono">{row.websiteClicks}</td>
                      <td className="px-2 py-2 text-right font-mono">{row.directionsClicks}</td>
                      <td className="py-2 pl-2 text-right font-mono">{row.inquiries}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xl font-bold text-slate-900">{locale === 'zh' ? '最近的詢價' : 'Recent inquiries'}</h3>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {inquiries?.length ?? '—'}
            </span>
          </div>
          {!inquiries ? (
            <p role="status">{locale === 'zh' ? '目前無法載入詢價。' : 'Inquiries are unavailable.'}</p>
          ) : inquiries.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">
              {locale === 'zh' ? '還沒有詢價。' : 'No inquiries yet.'}
            </p>
          ) : (
            <div className="max-h-[36rem] overflow-y-auto pr-1">
              <InquiryList inquiries={inquiries} locale={locale} showBusiness showDelivery />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
