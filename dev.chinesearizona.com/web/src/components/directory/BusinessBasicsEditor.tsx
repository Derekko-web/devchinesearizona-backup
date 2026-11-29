'use client';

import { useState } from 'react';

import {
  ADDRESS_MAX,
  DESCRIPTION_MAX,
  HOURS_MAX_ROWS,
  PHONE_MAX,
  SHORT_DESCRIPTION_MAX,
  WEBSITE_MAX,
  formatHoursText,
  type BusinessBasics,
} from '@/lib/business-basics';
import type { Locale } from '@/lib/types';

type Status = { message: string; tone: 'error' | 'success' };

const inputClass =
  'mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-100';
const labelClass = 'text-sm font-semibold text-slate-800';
const hintClass = 'mt-1 text-xs leading-5 text-slate-500';

// Phone, website, address, opening hours and descriptions for the approved
// owner (#576). Saves go live at once and are recorded in the change log.
// The listing page promises "Claim it free to update your details"; these are
// the details owners most often need to fix.
export function BusinessBasicsEditor({
  businessSlug,
  initialBasics,
  locale,
}: {
  businessSlug: string;
  initialBasics: BusinessBasics;
  locale: Locale;
}) {
  const zh = locale === 'zh';
  const [phone, setPhone] = useState(initialBasics.phone ?? '');
  const [website, setWebsite] = useState(initialBasics.website ?? '');
  const [address, setAddress] = useState(initialBasics.address ?? '');
  const [hoursText, setHoursText] = useState(formatHoursText(initialBasics.hours));
  const [shortEn, setShortEn] = useState(initialBasics.shortDescription.en);
  const [shortZh, setShortZh] = useState(initialBasics.shortDescription.zh);
  const [descriptionEn, setDescriptionEn] = useState(initialBasics.description.en);
  const [descriptionZh, setDescriptionZh] = useState(initialBasics.description.zh);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const id = (field: string) => `basics-${field}-${businessSlug}`;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      const response = await fetch(`/api/directory/businesses/${encodeURIComponent(businessSlug)}/basics`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-locale': locale },
        body: JSON.stringify({
          phone,
          website,
          address,
          hoursText,
          shortDescription: { en: shortEn, zh: shortZh },
          description: { en: descriptionEn, zh: descriptionZh },
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; basics?: BusinessBasics };
      if (response.ok && data.basics) {
        // Show what was saved, e.g. the website with https:// added.
        setWebsite(data.basics.website ?? '');
        setAddress(data.basics.address ?? '');
        setHoursText(formatHoursText(data.basics.hours));
      }
      setStatus({
        tone: response.ok ? 'success' : 'error',
        message: data.message ?? (zh ? '目前無法儲存商家資料。' : 'Unable to save your listing details right now.'),
      });
    } catch {
      setStatus({
        tone: 'error',
        message: zh ? '目前無法儲存商家資料，請檢查網路後再試。' : 'Unable to save. Check your connection and try again.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={save}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      data-testid="business-basics-editor"
    >
      <div className="space-y-2">
        <div className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">
          {zh ? '商家資料' : 'Listing details'}
        </div>
        <p className="max-w-2xl text-sm leading-6 text-slate-600">
          {zh
            ? '電話、網站、地址、營業時間與介紹。儲存後會立即顯示在你的公開商家頁。如需更改商家名稱或城市，請到聯絡頁留言給我們。'
            : 'Phone, website, address, opening hours and description. Changes show on your public page as soon as you save. To change the business name or city, send us a message on the contact page.'}
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <label htmlFor={id('phone')} className={labelClass}>
            {zh ? '電話' : 'Phone'}
          </label>
          <input
            id={id('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            maxLength={PHONE_MAX}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="(480) 555-0100"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={id('website')} className={labelClass}>
            {zh ? '網站' : 'Website'}
          </label>
          <input
            id={id('website')}
            type="text"
            inputMode="url"
            autoComplete="url"
            value={website}
            maxLength={WEBSITE_MAX}
            onChange={(event) => setWebsite(event.target.value)}
            placeholder="www.example.com"
            className={inputClass}
          />
          <p className={hintClass}>{zh ? '留空則不顯示。' : 'Leave empty to hide it.'}</p>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor={id('address')} className={labelClass}>
          {zh ? '地址' : 'Street address'}
        </label>
        <input
          id={id('address')}
          autoComplete="street-address"
          value={address}
          maxLength={ADDRESS_MAX}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="180 S Arizona Ave, Suite 102, Chandler, AZ 85225"
          className={inputClass}
        />
        <p className={hintClass}>
          {zh
            ? '留空則只顯示城市，適合到府服務或在家工作的商家。'
            : 'Leave empty to show only your city, for example if you visit customers or work from home.'}
        </p>
      </div>

      <div className="mt-5">
        <label htmlFor={id('hours')} className={labelClass}>
          {zh ? '營業時間' : 'Opening hours'}
        </label>
        <textarea
          id={id('hours')}
          rows={4}
          value={hoursText}
          onChange={(event) => setHoursText(event.target.value)}
          placeholder={'Monday - Friday: 9:00 - 17:00\nSaturday: 10:00 - 14:00\nSunday: Closed'}
          className={inputClass}
        />
        <p className={hintClass}>
          {zh
            ? `每行一筆，寫成「日期: 時間」，最多 ${HOURS_MAX_ROWS} 行。留空則不顯示營業時間。`
            : `One line each, written as "Day: hours", up to ${HOURS_MAX_ROWS} lines. Leave empty to hide opening hours.`}
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <label htmlFor={id('short-en')} className={labelClass}>
            {zh ? '一句話簡介（英文）' : 'One-line summary (English)'}
          </label>
          <input
            id={id('short-en')}
            value={shortEn}
            maxLength={SHORT_DESCRIPTION_MAX}
            onChange={(event) => setShortEn(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={id('short-zh')} className={labelClass}>
            {zh ? '一句話簡介（中文）' : 'One-line summary (Chinese)'}
          </label>
          <input
            id={id('short-zh')}
            lang="zh-Hant"
            value={shortZh}
            maxLength={SHORT_DESCRIPTION_MAX}
            onChange={(event) => setShortZh(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={id('description-en')} className={labelClass}>
            {zh ? '商家介紹（英文）' : 'About your business (English)'}
          </label>
          <textarea
            id={id('description-en')}
            rows={6}
            value={descriptionEn}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => setDescriptionEn(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={id('description-zh')} className={labelClass}>
            {zh ? '商家介紹（中文）' : 'About your business (Chinese)'}
          </label>
          <textarea
            id={id('description-zh')}
            lang="zh-Hant"
            rows={6}
            value={descriptionZh}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => setDescriptionZh(event.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {status ? (
        <p
          role="status"
          className={`mt-4 rounded-xl border px-3 py-2 text-sm leading-6 ${
            status.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {status.message}
        </p>
      ) : null}

      <div className="mt-5">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {saving ? (zh ? '儲存中…' : 'Saving…') : zh ? '儲存商家資料' : 'Save listing details'}
        </button>
      </div>
    </form>
  );
}
