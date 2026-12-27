import { Clock3 } from 'lucide-react';

import type { Locale } from '@/lib/types';

// The owner's next step, shown at the top of the dashboard (#451): the result
// of a checkout they just came back from, and claims still under review. The
// plan offer is shown once, inside the listing after its edit tools (#631).

export type OwnerPendingClaimSummary = {
  id: string;
  businessName: string;
  createdAt: string;
};

function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-Hant' : 'en-US', {
    dateStyle: 'medium',
    timeZone: 'America/Phoenix',
  }).format(new Date(value));
}

export function OwnerNextSteps({
  locale,
  pendingClaims,
  returnNotice,
}: {
  locale: Locale;
  pendingClaims: OwnerPendingClaimSummary[];
  returnNotice?: { message: string; tone: 'error' | 'success' | 'pending' };
}) {
  const zh = locale === 'zh';
  if (!returnNotice && pendingClaims.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4" data-testid="owner-next-steps" aria-label={zh ? '下一步' : 'Next steps'}>
      {returnNotice ? (
        <p
          role="status"
          className={`rounded-[1.25rem] border px-5 py-4 text-sm font-semibold leading-6 ${
            returnNotice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : returnNotice.tone === 'pending'
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {returnNotice.message}
        </p>
      ) : null}

      {pendingClaims.length > 0 ? (
        <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-slate-950">
                {zh ? '你的認領正在審核中' : 'Your claim is under review'}
              </h2>
              <ul className="space-y-1 text-sm leading-6 text-slate-700">
                {pendingClaims.map((claim) => (
                  <li key={claim.id}>
                    <span className="font-semibold">{claim.businessName}</span>
                    {zh
                      ? `，${formatDate(claim.createdAt, locale)} 送出`
                      : ` · sent ${formatDate(claim.createdAt, locale)}`}
                  </li>
                ))}
              </ul>
              <p className="text-sm leading-6 text-slate-600">
                {zh
                  ? '我們會人工審核每一筆認領，通常在一個工作天內完成。核准後，商家會出現在這一頁，你就可以更新資料、加入照片並查看客人聯絡次數。'
                  : 'We review every claim by hand, usually within one business day. Once it is approved, the listing appears on this page so you can update details, add photos and see how customers reach you.'}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
