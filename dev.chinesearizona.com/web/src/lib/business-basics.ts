import type { Business, Locale } from '@/lib/types';

// The listing basics an approved owner can change from the dashboard (#576):
// phone, website, street address, opening hours, and the short and full
// description in English and Chinese. Edits go live at once and are recorded
// in business_edit_log. The name and city still go through us.

export const PHONE_MAX = 40;
export const WEBSITE_MAX = 300;
export const ADDRESS_MAX = 200;
export const SHORT_DESCRIPTION_MAX = 240;
export const DESCRIPTION_MAX = 3000;
export const HOURS_MAX_ROWS = 14;
export const HOURS_LABEL_MAX = 80;
export const HOURS_VALUE_MAX = 80;

export type BusinessBasics = {
  phone: string | null;
  website: string | null;
  address: string | null;
  hours: Business['hours'];
  shortDescription: { en: string; zh: string };
  description: { en: string; zh: string };
};

export class BusinessBasicsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessBasicsError';
  }
}

// A request without every field (#586). Answered with 400, not 422.
export class BusinessBasicsMissingError extends BusinessBasicsError {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessBasicsMissingError';
  }
}

function pick(locale: Locale, en: string, zh: string) {
  return locale === 'zh' ? zh : en;
}

// Owners type plain text. Tags and control characters are removed, so nothing
// typed here can become markup anywhere the text is reused.
export function stripMarkup(value: string): string {
  return (
    value
      // Tags and comments, e.g. <b>, </a>, <!-- -->. A lone "<" as in "under < $50" stays.
      .replace(/<\/?[a-zA-Z!][^>]*>/g, '')
      // A leftover tag start with no ">", e.g. "</script" at the end (#586).
      .replace(/<(?=\/?[a-zA-Z!])/g, '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  );
}

function text(value: unknown): string {
  return typeof value === 'string' ? stripMarkup(value).trim() : '';
}

// Hours are edited as one line per row, "Label: value", for example
// "Monday - Friday: 9:00 - 17:00". The first ": " splits label from value, so
// times like 9:00 stay intact.
export function formatHoursText(hours: Business['hours']): string {
  return hours.map((row) => `${row.label}: ${row.value}`).join('\n');
}

export function parseHoursText(value: unknown, locale: Locale): Business['hours'] {
  const lines = text(value)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > HOURS_MAX_ROWS) {
    throw new BusinessBasicsError(
      pick(locale, `Please keep opening hours to ${HOURS_MAX_ROWS} lines.`, `營業時間請不要超過 ${HOURS_MAX_ROWS} 行。`)
    );
  }

  return lines.map((line) => {
    const split = line.indexOf(': ');
    const label = split > 0 ? line.slice(0, split).trim() : '';
    const rowValue = split > 0 ? line.slice(split + 2).trim() : '';
    if (!label || !rowValue) {
      throw new BusinessBasicsError(
        pick(
          locale,
          `Write each line of opening hours as "Day: hours", for example "Monday - Friday: 9:00 - 17:00". This line needs fixing: ${line}`,
          `營業時間每行請寫成「日期: 時間」，例如「Monday - Friday: 9:00 - 17:00」。這一行需要修正：${line}`
        )
      );
    }
    if (label.length > HOURS_LABEL_MAX || rowValue.length > HOURS_VALUE_MAX) {
      throw new BusinessBasicsError(pick(locale, 'One line of opening hours is too long.', '營業時間有一行太長。'));
    }
    return { label, value: rowValue };
  });
}

export function normalizeWebsite(value: unknown, locale: Locale): string | null {
  const raw = text(value);
  if (!raw) {
    return null;
  }

  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new BusinessBasicsError(pick(locale, 'Please enter a valid website address.', '請輸入有效的網站網址。'));
  }

  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || withScheme.length > WEBSITE_MAX) {
    throw new BusinessBasicsError(pick(locale, 'Please enter a valid website address.', '請輸入有效的網站網址。'));
  }

  return url.toString();
}

export function normalizePhone(value: unknown, locale: Locale): string | null {
  const raw = text(value);
  if (!raw) {
    return null;
  }

  const digits = raw.replace(/\D/g, '');
  if (raw.length > PHONE_MAX || digits.length < 7 || !/^[\d\s()+.\-x]+$/i.test(raw)) {
    throw new BusinessBasicsError(
      pick(locale, 'Please enter a phone number, for example (480) 555-0100.', '請輸入電話號碼，例如 (480) 555-0100。')
    );
  }

  return raw;
}

function limited(value: unknown, max: number, locale: Locale, label: { en: string; zh: string }): string {
  const result = text(value);
  if (result.length > max) {
    throw new BusinessBasicsError(
      pick(locale, `${label.en} is too long (up to ${max} characters).`, `${label.zh}太長了（最多 ${max} 字）。`)
    );
  }
  return result;
}

// Every save sends every field (#586). A request that leaves one out is
// rejected rather than saving that field as empty.
export const REQUIRED_BASICS_KEYS = ['phone', 'website', 'address', 'hoursText'] as const;
export const REQUIRED_BASICS_TEXT_KEYS = ['shortDescription', 'description'] as const;

export function missingBasicsKeys(body: Record<string, unknown>): string[] {
  const missing: string[] = REQUIRED_BASICS_KEYS.filter((key) => typeof body[key] !== 'string');
  for (const group of REQUIRED_BASICS_TEXT_KEYS) {
    const value = body[group];
    const record = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
    for (const language of ['en', 'zh']) {
      if (typeof record[language] !== 'string') {
        missing.push(`${group}.${language}`);
      }
    }
  }
  return missing;
}

export function parseBusinessBasics(body: Record<string, unknown>, locale: Locale): BusinessBasics {
  if (missingBasicsKeys(body).length > 0) {
    throw new BusinessBasicsMissingError(
      pick(
        locale,
        'Some listing details were missing, so nothing was saved. Reload the page and try again.',
        '部分商家資料沒有送出，所以沒有儲存任何變更。請重新整理頁面後再試一次。'
      )
    );
  }

  const shortDescription = (body.shortDescription ?? {}) as Record<string, unknown>;
  const description = (body.description ?? {}) as Record<string, unknown>;

  return {
    phone: normalizePhone(body.phone, locale),
    website: normalizeWebsite(body.website, locale),
    address: limited(body.address, ADDRESS_MAX, locale, { en: 'The address', zh: '地址' }) || null,
    hours: parseHoursText(body.hoursText, locale),
    shortDescription: {
      en: limited(shortDescription.en, SHORT_DESCRIPTION_MAX, locale, { en: 'The English summary', zh: '英文簡介' }),
      zh: limited(shortDescription.zh, SHORT_DESCRIPTION_MAX, locale, { en: 'The Chinese summary', zh: '中文簡介' }),
    },
    description: {
      en: limited(description.en, DESCRIPTION_MAX, locale, { en: 'The English description', zh: '英文介紹' }),
      zh: limited(description.zh, DESCRIPTION_MAX, locale, { en: 'The Chinese description', zh: '中文介紹' }),
    },
  };
}

export function businessBasicsOf(business: Business): BusinessBasics {
  return {
    phone: business.phone ?? null,
    website: business.website ?? null,
    address: business.address ?? null,
    hours: business.hours ?? [],
    shortDescription: { en: business.shortDescription?.en ?? '', zh: business.shortDescription?.zh ?? '' },
    description: { en: business.description?.en ?? '', zh: business.description?.zh ?? '' },
  };
}
