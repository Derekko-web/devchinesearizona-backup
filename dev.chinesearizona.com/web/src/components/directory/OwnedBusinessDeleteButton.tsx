'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { withLocale } from '@/lib/routing';
import type { Business, Locale } from '@/lib/types';

type OwnedBusinessDeleteButtonProps = {
  business: Pick<Business, 'name' | 'slug' | 'status'>;
  locale: Locale;
};

// "Hide this listing" (#582). It used to permanently delete the listing; now
// it only takes it off the site and keeps everything, so we can show it again.
export function OwnedBusinessDeleteButton({ business, locale }: OwnedBusinessDeleteButtonProps) {
  const router = useRouter();
  const zh = locale === 'zh';
  const name = zh ? business.name.zh || business.name.en : business.name.en;
  const contactHref = withLocale(locale, '/contact');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleHide() {
    setIsHiding(true);
    setStatus(null);

    try {
      const response = await fetch(`/api/directory/businesses/${encodeURIComponent(business.slug)}`, {
        method: 'DELETE',
        headers: { 'x-locale': locale },
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? (zh ? '目前無法隱藏這筆商家。' : 'Unable to hide this listing right now.'));
      }
      setStatus(data.message ?? null);
      setIsConfirming(false);
      router.refresh();
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : zh ? '目前無法隱藏這筆商家。' : 'Unable to hide this listing right now.'
      );
    } finally {
      setIsHiding(false);
    }
  }

  if (business.status === 'suppressed') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5" data-testid="listing-hidden-notice">
        <h3 className="text-base font-semibold text-slate-900">{zh ? '這筆商家已隱藏' : 'This listing is hidden'}</h3>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          {zh ? '它目前不會出現在網站上，資料都還保留著。如需重新顯示，請' : 'It does not appear on the site right now, and its details are kept. To show it again, '}
          <Link href={contactHref} className="font-semibold text-brand-700 underline underline-offset-4">
            {zh ? '到聯絡頁留言給我們' : 'send us a message on the contact page'}
          </Link>
          {zh ? '。' : '.'}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5" data-testid="hide-listing">
      <div className="space-y-2">
        <h3 className="text-base font-semibold text-rose-900">{zh ? '隱藏商家' : 'Hide this listing'}</h3>
        <p className="text-sm leading-6 text-rose-800">
          {zh
            ? `隱藏後，${name} 不會再出現在網站上。資料與照片都會保留，如需重新顯示，請到聯絡頁留言給我們。`
            : `Hiding ${name} takes it off the site. Its details and photos are kept, and you can ask us to show it again from the contact page.`}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {isConfirming ? (
          <>
            <p className="w-full text-sm font-semibold text-rose-900">
              {zh ? `確定要隱藏 ${name} 嗎？` : `Hide ${name} from the site now?`}
            </p>
            <button
              type="button"
              onClick={() => void handleHide()}
              disabled={isHiding}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isHiding ? (zh ? '隱藏中…' : 'Hiding…') : zh ? '是，隱藏它' : 'Yes, hide it'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isHiding) {
                  setIsConfirming(false);
                  setStatus(null);
                }
              }}
              disabled={isHiding}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {zh ? '取消' : 'Cancel'}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsConfirming(true);
              setStatus(null);
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-100"
          >
            {zh ? '隱藏這筆商家' : 'Hide this listing'}
          </button>
        )}

        {status ? (
          <p className="text-sm font-medium text-rose-800" aria-live="polite">
            {status}
          </p>
        ) : null}
      </div>
    </div>
  );
}
