'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { spokenLanguageOptions } from '@/lib/business-bilingual';
import { correctionFields, type Correction, type CorrectionQueue, type CorrectionValue } from '@/lib/correction-fields';
import { languageLabel } from '@/lib/i18n';
import { withLocale } from '@/lib/routing';
import type { Locale } from '@/lib/types';

const fieldClass = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900';
const actionClass = 'min-h-11 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-60';

function readable(value: CorrectionValue, locale: Locale) {
  if (!value || !value.length) return locale === 'zh' ? '未提供' : 'Not listed';
  if (typeof value === 'string') return value;
  return value.map((v) => typeof v === 'string' ? languageLabel(v, locale) : v.label + ': ' + v.value).join('\n');
}

function CorrectionEditor({ item, locale }: { item: Correction; locale: Locale }) {
  const router = useRouter();
  const zh = locale === 'zh';
  const [decision, setDecision] = useState<'dismissed' | 'applied' | 'verified' | ''>('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [remove, setRemove] = useState(false);
  const due = item.status !== 'pending';
  const { field } = item;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || saved || !decision) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/corrections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-locale': locale },
        body: JSON.stringify({
          id: item.id, field, decision, source: values.get('source'),
          confirmedClosure: values.has('closure'), remove,
          value: field === 'languages' ? values.getAll('value') : values.get('value'),
        }),
      });
      const data = await response.json();
      if (typeof data?.message !== 'string') throw new Error('Missing response');
      setMessage(data.message);
      if (response.ok) {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setMessage(zh ? '無法確認審核結果，請重新載入。' : 'We could not confirm the decision. Reload before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="border-t border-slate-200 py-3 text-sm">
      <summary className="cursor-pointer break-words py-1 font-semibold text-slate-900">
        {correctionFields[field][locale]} · {item.business_slug} · {(due ? item.next_review_at : item.created_at)?.slice(0, 10)}
      </summary>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 break-words rounded-lg bg-slate-50 p-4 leading-6">
          <Link className="font-semibold text-brand-700 underline" target="_blank" rel="noopener noreferrer"
            href={withLocale(locale, '/business/' + encodeURIComponent(item.business_slug))}>
            {zh ? '開啟商家頁面' : 'View listing'}
          </Link>
          <p className="whitespace-pre-wrap">
            <strong>{due ? (zh ? '上次確認' : 'Last verified') : (zh ? '回報時的資料' : 'At submission')}</strong>
            <br />{readable(due ? item.published_value : item.observed_value, locale)}
          </p>
          {!due ? (
            <>
              <p className="whitespace-pre-wrap">
                <strong>{zh ? '讀者回報（未核實）' : 'Reader report (unverified)'}</strong><br />{item.reader_note}
              </p>
              {item.reported_source ? <p>{item.reported_source}</p> : null}
            </>
          ) : null}
        </div>
        <form onSubmit={submit} className="space-y-3">
          <fieldset className="space-y-3" disabled={busy || saved}>
            <label className="block font-semibold">
              {zh ? '審核結果' : 'Decision'}
              <select className={fieldClass} required value={decision}
                onChange={(event) => { setDecision(event.target.value as typeof decision); setRemove(false); }}>
                <option value="" disabled>{zh ? '請選擇' : 'Choose a decision'}</option>
                <option value="applied">{zh ? '發布已核實的更正' : 'Publish a verified correction'}</option>
                {due ? <option value="verified">{zh ? '確認資料仍正確' : 'Confirm still accurate'}</option> : null}
                <option value="dismissed">{zh ? '結案，保留原資料' : 'Dismiss without changing the listing'}</option>
              </select>
            </label>
            {decision === 'applied' ? (
              field === 'status' ? (
                <label className="block font-semibold text-red-800">
                  <input name="closure" type="checkbox" required />{' '}
                  {zh ? '已確認永久停業，從目錄下架' : 'I confirmed permanent closure. Hide this listing.'}
                </label>
              ) : field === 'languages' ? (
                <fieldset className="flex flex-wrap gap-3">
                  <legend className="mb-1 font-semibold">{zh ? '已核實的語言' : 'Verified languages'}</legend>
                  {spokenLanguageOptions.map((language) => (
                    <label key={language}><input type="checkbox" name="value" value={language} /> {languageLabel(language, locale)}</label>
                  ))}
                  <p>{zh ? '未勾選代表未確認任何語言。' : 'Leave all unchecked only if no languages are confirmed.'}</p>
                </fieldset>
              ) : (
                <>
                  {field !== 'address' ? (
                    <label className="block">
                      <input type="checkbox" checked={remove} onChange={(event) => setRemove(event.target.checked)} />{' '}
                      {zh ? '移除此錯誤資訊' : 'Remove this incorrect detail'}
                    </label>
                  ) : null}
                  {!remove ? (
                    <label className="block font-semibold">
                      {zh ? '已核實的新資料' : 'Verified replacement'}
                      {field === 'hours_json' ? (
                        <textarea name="value" className={fieldClass} required rows={5}
                          placeholder={zh ? '週一至週五: 09:00 - 17:00' : 'Monday - Friday: 09:00 - 17:00'} />
                      ) : <input name="value" className={fieldClass} required maxLength={300} />}
                    </label>
                  ) : null}
                </>
              )
            ) : null}
            <label className="block font-semibold">
              {zh ? '查證依據或駁回原因（不公開）' : 'Independent evidence or reason for dismissal (private)'}
              <textarea className={fieldClass} name="source" minLength={3} maxLength={300} rows={2} required />
            </label>
            <button className={actionClass} type="submit" disabled={!decision}>
              {busy ? (zh ? '儲存中…' : 'Saving…') : (zh ? '確認決定' : 'Save decision')}
            </button>
          </fieldset>
          <p role="status">{message}</p>
        </form>
      </div>
    </details>
  );
}

export function BusinessCorrectionsPanel({ queue, locale }: { queue: CorrectionQueue | null; locale: Locale }) {
  const zh = locale === 'zh';
  return (
    <section id="directory-corrections" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-xl font-bold text-slate-900">{zh ? '商家資料更正' : 'Listing corrections'} · {queue?.count ?? '—'}</h3>
      {!queue ? (
        <p role="status">{zh ? '目前無法載入更正佇列。' : 'The corrections queue is unavailable.'}</p>
      ) : (
        <>
          <p className="text-sm leading-6 text-slate-600">
            {zh
              ? '優先審核停業、電話、地址及網址，每次顯示最多 30 筆。請向商家查證，勿直接採用回報文字。'
              : 'Closures and contact changes appear first, up to 30 at a time. Verify each detail with the business before publishing.'}
          </p>
          {queue.pending.length ? queue.pending.map((item) =>
            <CorrectionEditor key={item.id} item={item} locale={locale} />) :
            <p className="text-sm">{zh ? '目前沒有待審核的更正。' : 'No pending corrections.'}</p>}
          {queue.due.length ? (
            <section>
              <h4 className="font-semibold">{zh ? '需要重新核對' : 'Due for recheck'}</h4>
              {queue.due.map((item) => <CorrectionEditor key={item.id} item={item} locale={locale} />)}
            </section>
          ) : null}
          <details>
            <summary className="cursor-pointer font-semibold">{zh ? '近期審核記錄' : 'Recent decisions'}</summary>
            {queue.history.map((item) => (
              <article key={item.id} className="mt-3 space-y-1 break-words border-t border-slate-200 pt-3 text-sm leading-6">
                <h4 className="font-semibold">{item.reviewed_at?.slice(0, 10)} · {item.business_slug} · {correctionFields[item.field][locale]}</h4>
                <p className="whitespace-pre-wrap">
                  {item.status === 'dismissed' ? (zh ? '已駁回' : 'Dismissed')
                    : item.status === 'verified' ? (zh ? '資料仍正確' : 'Confirmed accurate')
                    : readable(item.observed_value, locale) + ' → ' + readable(item.published_value, locale)}
                </p>
                <p>{item.review_source}</p>
                {item.next_review_at ? <p>{zh ? '下次核對' : 'Recheck'} · {item.next_review_at.slice(0, 10)}</p> : null}
              </article>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
