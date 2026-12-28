'use client';

import { useState, type FormEvent } from 'react';

import { browserMetricContext } from '@/lib/directory-metrics.client';
import { INQUIRY_HONEYPOT_FIELD } from '@/lib/business-inquiry-fields';
import { intakeEmailNotice, publicFormHeaders } from '@/lib/public-intake-notice';
import type { Locale } from '@/lib/types';

import { useFormReady } from './useFormReady';

type BusinessInquiryFormProps = {
  businessName: string;
  businessSlug: string;
  locale: Locale;
  privacyHref: string;
  medical?: boolean;
  intakeOnly?: boolean;
};

type SubmitState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; message: string } | { kind: 'error'; message: string };

const inputClassName =
  'w-full rounded-md border border-[#d7cabe] bg-white px-3 py-2.5 text-sm text-[#2c2722] placeholder:text-[#a29586] focus:border-[#bd2730] focus:outline-none focus:ring-2 focus:ring-[#bd2730]/20';

export function BusinessInquiryForm({ businessName, businessSlug, locale, privacyHref, medical = false, intakeOnly = false }: BusinessInquiryFormProps) {
  const [inquiryType, setInquiryType] = useState<'question' | 'quote'>('question');
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const zh = locale === 'zh';
  const ready = useFormReady();
  const idPrefix = `inquiry-${businessSlug}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || state.kind === 'sending') return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    setState({ kind: 'sending' });

    try {
      const response = await fetch('/api/directory/inquiries', {
        method: 'POST',
        referrerPolicy: intakeOnly ? 'origin' : 'no-referrer',
        headers: publicFormHeaders(locale, intakeOnly),
        body: JSON.stringify({
          ...fields,
          businessSlug,
          inquiryType,
          pagePath: window.location.pathname,
          metrics: intakeOnly ? undefined : browserMetricContext(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      const message = data.message ?? (zh ? '目前無法送出訊息，請稍後再試。' : 'Unable to send your message right now.');

      if (!response.ok || typeof data.message !== 'string' || !data.message.trim()) {
        if (intakeOnly && response.status === 400) {
          // Clear only the hidden field so a visitor can retry after browser autofill.
          const hidden = form.elements.namedItem(INQUIRY_HONEYPOT_FIELD);
          if (hidden instanceof HTMLInputElement) hidden.value = '';
        }
        setState({ kind: 'error', message });
        return;
      }

      form.reset();
      setState({ kind: 'sent', message });
    } catch {
      setState({
        kind: 'error',
        message: zh ? '網路連線失敗，請稍後再試。' : 'Network error. Please try again.',
      });
    }
  }

  const typeOptions = [
    { value: 'question' as const, label: zh ? '提問' : 'Ask a question' },
    { value: 'quote' as const, label: zh ? '索取報價' : 'Request a quote' },
  ];

  return (
    <form method="post" onSubmit={handleSubmit} className="relative space-y-3">
      <noscript>{zh ? '請啟用 JavaScript 以送出表單。' : 'Enable JavaScript to submit this form.'}</noscript>
      {intakeOnly ? (
        <div>
          <h2 className="text-lg font-semibold text-[#2c2722]">
            {zh ? '詢問商家資料' : 'Ask about this listing'}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#6d6258]">
            {zh
              ? '訊息將儲存在本站，待審核，不會直接寄給商家。如有急事，請直接聯絡商家。'
              : 'The directory saves messages for review. They do not go directly to the business. For urgent questions, contact the business directly.'}
          </p>
        </div>
      ) : (
        <div>
          <h2 className="text-lg font-semibold text-[#2c2722]">
            {medical ? (zh ? '詢問診所資訊' : 'Ask about this practice') : zh ? '詢價' : 'Ask a question / Request a quote'}
            <span className="ml-2 text-sm font-medium text-[#705e52]">
              {medical ? (zh ? 'Ask about this practice' : '詢問診所資訊') : zh ? 'Ask a question / Request a quote' : '詢價'}
            </span>
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#6d6258]">
            {zh
              ? `訊息會存入本網站的收件匣，網站人員與已認領商家的業主可以查看。若需及時回覆，請直接聯絡 ${businessName}。`
              : `The directory inbox is visible to staff and the approved listing owner. For a time-sensitive request, contact ${businessName} directly.`}
          </p>
        </div>
      )}

      {medical ? (
        <p id={`${idPrefix}-avoid-private`} className="rounded-xl bg-[#f2e6d5] p-3 text-sm leading-6 text-[#5d4231]">
          {zh ? '僅供詢問一般資訊，例如服務語言或營業時間。請勿填寫病情、病歷或保險資料。' : 'Ask general questions about languages or office hours. Keep symptoms, medical records and insurance details out of this form.'}
        </p>
      ) : intakeOnly ? null : (
      <div role="radiogroup" aria-label={zh ? '詢問類型' : 'Request type'} className="grid grid-cols-2 gap-2">
        {typeOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={inquiryType === option.value}
            onClick={() => setInquiryType(option.value)}
            className={`h-10 rounded-md border text-sm font-semibold transition ${
              inquiryType === option.value
                ? 'border-[#bd2730] bg-[#bd2730] text-white'
                : 'border-[#d7cabe] bg-white text-[#3d342e] hover:border-[#bd2730] hover:text-[#bd2730]'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-xs font-semibold text-[#5f554c]">
            {zh ? '姓名' : 'Name'}
          </label>
          <input id={`${idPrefix}-name`} name="name" required maxLength={120} autoComplete="name" className={inputClassName} />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-phone`} className="mb-1 block text-xs font-semibold text-[#5f554c]">
            {zh ? '電話（選填）' : 'Phone (optional)'}
          </label>
          <input
            id={`${idPrefix}-phone`}
            name="phone"
            type="tel"
            maxLength={40}
            autoComplete="tel"
            className={inputClassName}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-email`} className="mb-1 block text-xs font-semibold text-[#5f554c]">
          Email
        </label>
        <input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          className={inputClassName}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-message`} className="mb-1 block text-xs font-semibold text-[#5f554c]">
          {zh ? '訊息' : 'Message'}
        </label>
        <textarea
          id={`${idPrefix}-message`}
          name="message"
          aria-describedby={medical ? `${idPrefix}-avoid-private` : undefined}
          required
          maxLength={2000}
          rows={4}
          placeholder={
            medical ? (zh ? '哪一天有提供國語服務？' : 'Which days is Mandarin available?') :
            inquiryType === 'quote'
              ? zh
                ? '需要什麼服務？時間、地點、預算？'
                : 'What do you need? When, where, and your budget?'
              : zh
                ? '想問什麼？'
                : 'What would you like to know?'
          }
          className={inputClassName}
        />
      </div>

      {/* Honeypot: hidden from people and screen readers, filled only by bots. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${idPrefix}-${INQUIRY_HONEYPOT_FIELD}`}>Company website</label>
        <input
          id={`${idPrefix}-${INQUIRY_HONEYPOT_FIELD}`}
          name={INQUIRY_HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      <p className="text-xs leading-5 text-[#766b61]">
        {intakeOnly ? (
          <>
            <span className="mb-1 block text-sm leading-6 text-[#54483e]">{intakeEmailNotice[locale]}</span>
            {zh
              ? '送出即表示你同意本站儲存姓名、聯絡方式與訊息供審核。商家帳戶恢復後，該商家經核准的業主可能會看到這些資料。請勿填寫敏感資訊。'
              : 'By sending, you agree to the directory storing your name, contact details and message for review. The approved owner of this listing may see them once account access resumes. Leave out sensitive information.'}
            <a href={privacyHref} className="ml-1 underline hover:text-[#bd2730]">
              {zh ? '隱私權政策' : 'Privacy policy'}
            </a>
          </>
        ) : zh ? (
          <>
            送出即表示你同意我們把你的姓名、聯絡方式和訊息提供給這家商家，讓對方回覆你。我們不會販售你的資料。
            <a href={privacyHref} className="ml-1 underline hover:text-[#bd2730]">
              隱私權政策
            </a>
          </>
        ) : (
          <>
            By sending, you agree that we share your name, contact details, and message with this business so it can
            reply. We never sell your information.
            <a href={privacyHref} className="ml-1 underline hover:text-[#bd2730]">
              Privacy policy
            </a>
          </>
        )}
      </p>

      <button
        type="submit"
        disabled={!ready || state.kind === 'sending'}
        className="inline-flex h-11 w-full items-center justify-center rounded-md bg-[#bd2730] px-5 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(189,39,48,0.2)] transition hover:bg-[#a91f27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bd2730]/35 disabled:cursor-wait disabled:opacity-70"
      >
        {state.kind === 'sending' ? (zh ? '送出中…' : 'Sending…') : zh ? '送出' : 'Send'}
      </button>

      <p
        aria-live="polite"
        className={`min-h-5 text-sm font-medium ${state.kind === 'error' ? 'text-[#a91f27]' : 'text-[#4d744b]'}`}
      >
        {state.kind === 'sent' || state.kind === 'error' ? state.message : null}
      </p>
    </form>
  );
}
