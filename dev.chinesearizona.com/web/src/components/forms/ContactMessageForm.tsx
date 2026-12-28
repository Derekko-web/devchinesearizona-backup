'use client';

import { Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { INQUIRY_HONEYPOT_FIELD } from '@/lib/business-inquiry-fields';
import { buildListingSuggestion, listingSuggestionLabels, listingSuggestionLimits } from '@/lib/listing-suggestion';
import { intakeEmailNotice, publicFormHeaders } from '@/lib/public-intake-notice';
import type { Locale } from '@/lib/types';

import { useFormReady } from './useFormReady';

const fieldClassName =
  'mt-1.5 w-full rounded-[8px] border border-[#dccbbc] bg-white px-3 py-2.5 text-sm text-[#352720] outline-none placeholder:text-[#9a897e] focus:border-brand-300';
const labelClassName = 'block text-sm font-semibold text-[#3d2f27]';

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; message: string }
  | { kind: 'error'; message: string };

type ContactMessageFormProps = {
  locale: Locale;
  intakeOnly?: boolean;
  suggestListing?: boolean;
  campaign?: boolean;
};

export function ContactMessageForm({ locale, intakeOnly = false, suggestListing = false, campaign = false }: ContactMessageFormProps) {
  const listing = intakeOnly && suggestListing;
  // Changing topics must not carry a message or receipt into the other form.
  const pilot = intakeOnly && !listing && campaign;
  return <ContactForm key={listing ? 'listing' : pilot ? 'campaign' : 'contact'}
    locale={locale} intakeOnly={intakeOnly} listing={listing} pilot={pilot} />;
}

function ContactForm({ locale, intakeOnly, listing, pilot }: { locale: Locale; intakeOnly: boolean; listing: boolean; pilot: boolean }) {
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const zh = locale === 'zh';
  const ready = useFormReady();
  const labels = listingSuggestionLabels[locale];
  const prefix = pilot ? (zh ? '【雙語文案免費諮詢】\n' : '[Bilingual campaign check]\n') : '';
  const lockFields = (listing || pilot) && state.kind === 'sending';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || state.kind === 'sending') return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '');
    const contact = String(data.get('contact') ?? '');
    const suggestion = listing ? buildListingSuggestion(locale, data) : null;
    if (suggestion && 'error' in suggestion) {
      setState({ kind: 'error', message: suggestion.error });
      const field = form.elements.namedItem(suggestion.field);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    const message = suggestion?.message ?? String(data.get('message') ?? '');

    if (!name.trim() || !contact.trim() || !message.trim()) {
      setState({
        kind: 'error',
        message: listing
          ? (zh ? '請填寫你的姓名及 Email 或電話。' : 'Enter your name and an email address or phone number.')
          : (zh ? '請填寫姓名、聯絡方式與訊息內容。' : 'Please fill in your name, how to reach you and your message.'),
      });
      return;
    }

    setState({ kind: 'sending' });
    try {
      const response = await fetch('/api/advertise/inquiries', {
        method: 'POST',
        referrerPolicy: intakeOnly ? 'origin' : undefined,
        headers: publicFormHeaders(locale, intakeOnly),
        body: JSON.stringify({
          kind: 'contact',
          name,
          contact,
          message: prefix + message,
          pagePath: window.location.pathname,
          [INQUIRY_HONEYPOT_FIELD]: String(data.get(INQUIRY_HONEYPOT_FIELD) ?? ''),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { message?: string };

      if (!response.ok || typeof result.message !== 'string' || !result.message.trim()) {
        if (intakeOnly && response.status === 400) {
          // Clear only the hidden field so a visitor can retry after browser autofill.
          const hidden = form.elements.namedItem(INQUIRY_HONEYPOT_FIELD);
          if (hidden instanceof HTMLInputElement) hidden.value = '';
        }
        setState({
          kind: 'error',
          message: typeof result.message === 'string' && result.message.trim()
            ? result.message
            : (zh ? '目前無法送出訊息，請稍後再試。' : 'Unable to send your message right now. Please try again.'),
        });
        return;
      }

      form.reset();
      setState({
        kind: 'sent',
        message: result.message,
      });
    } catch {
      setState({
        kind: 'error',
        message: zh ? '目前無法送出訊息，請檢查網路後再試。' : 'Unable to send your message. Check your connection and try again.',
      });
    }
  }

  const contactFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="contact-name" className={labelClassName}>
          {zh ? '你的姓名' : 'Your name'}
        </label>
        <input id="contact-name" name="name" required maxLength={120} autoComplete="name" readOnly={lockFields} className={fieldClassName} />
      </div>
      <div>
        <label htmlFor="contact-reach" className={labelClassName}>
          {zh ? 'Email 或電話' : 'Email or phone'}
        </label>
        <input id="contact-reach" name="contact" required maxLength={200} readOnly={lockFields}
          aria-describedby={intakeOnly ? 'contact-reach-help' : undefined} className={fieldClassName} />
        {intakeOnly && (
          <p id="contact-reach-help" className="mt-1 text-sm leading-5 text-[#624f42]">
            {zh ? '希望透過電子郵件收到回覆，請填寫電子郵件地址，也可以留下電話號碼。'
              : 'Enter your email for a reply by email, or leave a phone number.'}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <form
      id="contact-message-form"
      method="post"
      onSubmit={handleSubmit}
      onInput={(listing || pilot) && (state.kind === 'error' || state.kind === 'sent') ? () => setState({ kind: 'idle' }) : undefined}
      className="relative grid gap-4 rounded-[8px] border border-[#e4d6c7] bg-white p-5 shadow-sm sm:p-6"
    >
      <noscript>{zh ? '請啟用 JavaScript 以送出表單。' : 'Enable JavaScript to submit this form.'}</noscript>
      {listing ? (['businessName', 'businessCity', 'businessSource'] as const).map((field) => (
        <div className="min-w-0" key={field}>
          <label htmlFor={`contact-${field}`} className={labelClassName}>
            {labels[field]}
          </label>
          <input
            id={`contact-${field}`}
            name={field}
            type="text"
            required
            maxLength={listingSuggestionLimits[field]}
            autoComplete="off"
            readOnly={lockFields}
            className={fieldClassName}
          />
        </div>
      )) : contactFields}

      <div>
        <label htmlFor="contact-message-body" className={labelClassName}>
          {listing ? (zh ? '補充說明（選填）' : 'Details (optional)') : (zh ? '訊息' : 'Message')}
        </label>
        <textarea
          id="contact-message-body"
          name="message"
          required={!listing}
          maxLength={listing ? listingSuggestionLimits.message : 2000 - prefix.length}
          placeholder={pilot ? (zh ? '商家名稱、推廣項目、日期及發布管道' : 'Business, offer, dates and where you would share it') : undefined}
          rows={listing ? 3 : 5}
          readOnly={lockFields}
          className={fieldClassName}
        />
      </div>

      {listing ? (
        <fieldset className="min-w-0 border-t border-[#e4d6c7] pt-3">
          <legend className="pr-3 text-sm font-semibold text-[#3d2f27]">
            {zh ? '你的聯絡資料（不公開）' : 'Your contact details (private)'}
          </legend>
          {contactFields}
        </fieldset>
      ) : null}

      {/* Honeypot: hidden from people and screen readers, filled only by bots. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`contact-${INQUIRY_HONEYPOT_FIELD}`}>Company website</label>
        <input
          id={`contact-${INQUIRY_HONEYPOT_FIELD}`}
          name={INQUIRY_HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>

      {intakeOnly && <p className="text-sm leading-6 text-[#624f42]">{intakeEmailNotice[locale]}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!ready || state.kind === 'sending'}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-brand-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {state.kind === 'sending' ? (zh ? '送出中…' : 'Sending…')
            : pilot ? (zh ? '送出免費諮詢' : 'Request a free check')
            : listing ? (zh ? '送出建議' : 'Send suggestion') : (zh ? '送出訊息' : 'Send message')}
        </button>
      </div>

      <div aria-live="polite">
        {state.kind === 'sent' ? (
          <p
            role="status"
            data-testid="contact-message-sent"
            className="rounded-[8px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold leading-6 text-emerald-800"
          >
            {state.message}
          </p>
        ) : null}
        {state.kind === 'error' ? (
          <p className="rounded-[8px] border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium leading-6 text-brand-800">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
