import Link from 'next/link';

import type { AutoApprovedClaim } from '@/lib/directory-moderation';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';

function formatDateTime(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-Hant' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Phoenix',
  }).format(new Date(value));
}

// Claims approved instantly because the owner signed in with Google using the
// listing's email on record (#537), so staff can check and undo them.
export function AdminAutoApprovedClaimsPanel({ claims, locale }: { claims: AutoApprovedClaim[]; locale: Locale }) {
  const zh = locale === 'zh';

  return (
    <section id="admin-auto-approved-claims" className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">{zh ? '自動核准的認領' : 'Automatically approved claims'}</h2>
        <p className="max-w-3xl text-sm leading-6 text-slate-600">
          {zh
            ? '主理人以 Google 登入，且 Google 驗證的 Email 與商家公開的 Email 完全相同時，認領會立即核准。若要撤銷：在 Supabase 把該商家的 owner_profile_id 設為 null，並把這筆認領的 status 改為 rejected。'
            : 'Approved instantly because the owner signed in with Google and the Google-verified email exactly matches the listing’s email on record. To undo one: in Supabase, set the listing’s owner_profile_id to null and this claim’s status to rejected.'}
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        {claims.length === 0 ? (
          <p className="text-sm text-slate-500">{zh ? '目前沒有自動核准的認領。' : 'No automatic approvals yet.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {claims.map((claim) => (
              <li key={claim.id} className="space-y-1 py-3 first:pt-0 last:pb-0" data-testid="admin-auto-approved-claim">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  {claim.businessSlug ? (
                    <Link
                      href={withLocale(locale, `/business/${claim.businessSlug}`)}
                      className="font-semibold text-slate-900 hover:text-brand-800 hover:underline"
                    >
                      {claim.businessName}
                    </Link>
                  ) : (
                    <span className="font-semibold text-slate-900">{claim.businessName}</span>
                  )}
                  {claim.reviewedAt ? (
                    <span className="text-xs text-slate-500">{formatDateTime(claim.reviewedAt, locale)}</span>
                  ) : null}
                </div>
                <p className="break-words text-sm text-slate-700">
                  {claim.claimantName} · {claim.email}
                </p>
                <p className="text-xs text-slate-500">{claim.reviewNote}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
