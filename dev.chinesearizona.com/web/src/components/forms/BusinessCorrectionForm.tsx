'use client';

import { PencilLine } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { correctionFields } from '@/lib/correction-fields';
import { correctionEmailNotice, publicFormHeaders } from '@/lib/public-intake-notice';
import type { Locale } from '@/lib/types';

import { useFormReady } from './useFormReady';

const input = 'mt-1.5 block w-full rounded-lg border border-[#b7a797] bg-white px-3 py-2.5 text-base text-[#2c2722] focus-visible:outline-2 focus-visible:outline-[#bd2730]';

export function BusinessCorrectionForm({ slug, locale, intakeOnly = false }: { slug: string; locale: Locale; intakeOnly?: boolean }) {
  const zh = locale === 'zh';
  const ready = useFormReady();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy || sent) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/directory/corrections', {
        method: 'POST',
        referrerPolicy: intakeOnly ? 'origin' : undefined,
        headers: publicFormHeaders(locale, intakeOnly),
        body: JSON.stringify({ ...fields, slug }),
      });
      const data = await response.json();
      if (typeof data?.message !== 'string') throw new Error('Missing response');
      setMessage(data.message);
      setSent(response.status === 201);
    } catch {
      setMessage(zh ? '無法確認收到回報，請稍後再試。' : 'We could not confirm your report. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details id="suggest-change" className="[&[open]]:basis-full">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-[#3d342e] transition hover:text-[#bd2730] [&::-webkit-details-marker]:hidden">
        <PencilLine className="h-4 w-4" aria-hidden="true" />
        {zh ? '回報資料異動' : 'Report a change'}
      </summary>
      <form method="post" onSubmit={submit} aria-busy={busy} className="mt-2 max-w-xl rounded-lg border border-[#dfd4c8] bg-[#fbf7f0] p-4 sm:p-5">
        <noscript>{zh ? '請啟用 JavaScript 以送出表單。' : 'Enable JavaScript to submit this form.'}</noscript>
        {!sent ? (
          <fieldset className="space-y-4" disabled={!ready || busy}>
            <p className="leading-6">
              {intakeOnly
                ? (zh ? '回報內容將私下儲存，待審核。請勿填寫私人聯絡資料。' : 'Corrections are saved privately for review. Leave out personal contact details.')
                : zh
                ? '不需登入。編輯會先核對資料，回報內容不會公開。請勿填寫私人聯絡資料。'
                : 'No sign-in needed. An editor will check your report privately. Leave out personal contact details.'}
            </p>
            <label className="block font-semibold">
              {zh ? '哪一項有變動？' : 'Which detail changed?'}
              <select name="field" required defaultValue="" className={input}>
                <option disabled value="">{zh ? '選擇一項' : 'Choose a detail'}</option>
                {Object.entries(correctionFields).map(([field, label]) =>
                  <option key={field} value={field}>{label[locale]}</option>)}
              </select>
            </label>
            <label className="block font-semibold">
              {zh ? '請說明異動內容' : 'What should we check?'}
              <textarea
                name="note" required minLength={2} maxLength={500} rows={3} className={input}
                placeholder={zh ? '例如，店門口公告週一公休。' : 'For example, the sign on the door says closed Mondays.'}
              />
            </label>
            <label className="block font-semibold">
              {zh ? '公開資料連結（選填）' : 'Public source link (optional)'}
              <input name="source" type="url" maxLength={300} placeholder="https://" className={input} />
            </label>
            <input hidden name="fax" autoComplete="off" tabIndex={-1} aria-hidden="true" />
            {intakeOnly && <p className="text-sm leading-6">{correctionEmailNotice[locale]}</p>}
            <button type="submit" className="min-h-11 rounded-lg bg-[#a51f28] px-5 text-base font-semibold text-white disabled:opacity-60">
              {busy ? (zh ? '送出中…' : 'Sending…') : (zh ? '送交審核' : 'Send for review')}
            </button>
          </fieldset>
        ) : null}
        <p role="status" className={sent ? 'font-semibold text-[#345735]' : 'mt-3 font-semibold text-[#a51f28]'}>{message}</p>
      </form>
    </details>
  );
}
