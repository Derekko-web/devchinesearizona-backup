import 'server-only';

import { ADDRESS_MAX, normalizePhone, normalizeWebsite, parseHoursText, stripMarkup, WEBSITE_MAX } from '@/lib/business-basics';
import { isSpokenLanguage, parseBilingualDetails } from '@/lib/business-bilingual';
import { correctionFields, type CorrectionField, type CorrectionValue } from '@/lib/correction-fields';
import { hasPlaceholderDomain, hasPlaceholderPhone } from '@/lib/directory-visibility';
import { normalizePhoneDigits } from '@/lib/phone';
import { defaultSiteProfile, resolveSiteProfileFromRequestHosts } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

export function isArizonaCorrectionRequest(request: Request) {
  return resolveSiteProfileFromRequestHosts({
    host: request.headers.get('host') || new URL(request.url).host,
    forwardedHost: request.headers.get('x-forwarded-host'),
  }).key === defaultSiteProfile.key;
}

// Same-origin JSON only, bounded even for chunked requests without a length.
export async function readCorrectionBody(request: Request): Promise<Record<string, unknown> | null> {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '') ||
      request.headers.get('sec-fetch-site') === 'cross-site' ||
      Number(request.headers.get('content-length')) > 12_288 || !request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 12_288) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(raw + decoder.decode());
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function plain(value: unknown): string {
  return typeof value === 'string' ? stripMarkup(value).trim() : '';
}

function isField(value: unknown): value is CorrectionField {
  return typeof value === 'string' && Object.hasOwn(correctionFields, value);
}

function webLink(raw: string, locale: Locale): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) return null;
  try {
    const normalized = normalizeWebsite(raw, locale);
    if (!normalized || normalized.length > WEBSITE_MAX) return null;
    const url = new URL(normalized);
    return url.username || url.password ? null : normalized;
  } catch {
    return null;
  }
}

export function parseCorrection(body: Record<string, unknown> | null, locale: Locale) {
  if (!body || !isField(body.field) || body.fax || typeof body.slug !== 'string' ||
    !/^[\p{L}\p{N}_.-]{1,200}$/u.test(body.slug)) return null;
  const note = plain(body.note);
  if (note.length < 2 || note.length > 500 || (body.source != null && typeof body.source !== 'string')) return null;
  const source = plain(body.source);
  const link = source ? webLink(source, locale) : null;
  if (source && !link) return null;
  return { slug: body.slug, field: body.field, note, source: link };
}

export type CorrectionReview = {
  id: string;
  field: CorrectionField;
  source: string;
  decision: 'applied' | 'dismissed' | 'verified';
  value: CorrectionValue;
};

export function parseCorrectionReview(body: Record<string, unknown> | null, locale: Locale): CorrectionReview | null {
  if (!body || !isField(body.field) || typeof body.id !== 'string' ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)) return null;
  const source = plain(body.source);
  if (source.length < 3 || source.length > 300) return null;
  const { id, field, decision } = body;
  if (decision === 'dismissed' || decision === 'verified') return { id, field, decision, source, value: null };
  if (decision !== 'applied') return null;

  let value: CorrectionValue = null;
  const raw = plain(body.value);
  try {
    if (field === 'status') {
      if (body.confirmedClosure !== true) return null;
      value = 'suppressed';
    } else if (body.remove === true && ['phone', 'website', 'menu_url', 'hours_json'].includes(field)) {
      value = field === 'hours_json' ? [] : null;
    } else if (field === 'languages') {
      if (!Array.isArray(body.value) || !body.value.every(isSpokenLanguage)) return null;
      value = parseBilingualDetails({ languages: body.value }, locale).languages;
    } else if (!raw) {
      return null;
    } else if (field === 'website' || field === 'menu_url') {
      value = webLink(raw, locale);
      if (!value || hasPlaceholderDomain(value)) return null;
    } else if (field === 'phone') {
      value = normalizePhone(raw, locale);
      if (!value || hasPlaceholderPhone(value) || normalizePhoneDigits(value)?.startsWith('9137389399')) return null;
    } else if (field === 'address') {
      if (raw.length < 2 || raw.length > ADDRESS_MAX) return null;
      value = raw;
    } else if (field === 'hours_json') {
      value = parseHoursText(raw, locale);
    }
  } catch {
    return null;
  }
  return { id, field, source, decision, value };
}
