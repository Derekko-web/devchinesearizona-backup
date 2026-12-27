'use client';

import { Check, Link2 } from 'lucide-react';
import { useState } from 'react';

import type { Locale } from '@/lib/types';

// Only copy the public search path and known filters, never tracking
// parameters or a full browser URL that might include a private fragment.
export function CopySearchLink({ href, locale, copyLabel }: { href: string; locale: Locale; copyLabel?: string }) {
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState('');
  const label = copyLabel ?? (locale === 'zh' ? '複製搜尋連結' : 'Copy search link');

  async function copyLink() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManualLink('');
    } catch {
      setCopied(false);
      setManualLink(url);
    }
  }

  return (
    <div className="flex max-w-full flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copyLink}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
      >
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
        <span aria-live="polite">{copied ? (locale === 'zh' ? '已複製連結' : 'Link copied') : label}</span>
      </button>
      {manualLink ? (
        <label className="flex min-w-0 flex-col gap-1 text-sm text-[#5c493d]">
          {locale === 'zh' ? '請選取並複製以下連結' : 'Select and copy this link'}
          <input
            readOnly
            value={manualLink}
            onFocus={(event) => event.currentTarget.select()}
            className="w-full rounded-lg border border-[#d9c8b6] bg-white px-2 py-1.5 text-base"
          />
        </label>
      ) : null}
    </div>
  );
}
