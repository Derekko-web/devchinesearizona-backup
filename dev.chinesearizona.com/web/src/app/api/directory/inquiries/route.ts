import { NextRequest, NextResponse } from 'next/server';

import { intakePostDenied, savedForReview, unsavedIntakeMessage } from '@/app/api/public-intake';
import { INQUIRY_HONEYPOT_FIELD } from '@/lib/business-inquiry-fields';
import { BusinessLeadError, parseBusinessInquiryInput, submitBusinessInquiry } from '@/lib/business-leads';
import { isMetricContext } from '@/lib/directory-metrics';
import { recordDirectoryMetric } from '@/lib/directory-metrics.server';
import { readJsonObject } from '@/lib/bounded-json';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';
import type { Locale } from '@/lib/types';

const INQUIRY_LIMIT = 5;
const INQUIRY_WINDOW_MS = 10 * 60_000;

function successMessage(locale: Locale) {
  if (isPublicIntakeOnly()) return savedForReview(locale);
  return locale === 'zh'
    ? '訊息已存入目錄收件匣。如需立即回覆，請直接聯絡商家。'
    : 'Sent to the directory inbox. For an urgent reply, contact the business directly.';
}

export async function POST(request: NextRequest) {
  const denied = intakePostDenied(request, '/api/directory/inquiries');
  if (denied) return denied;
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const visitorAddress = getClientAddress(request);

  if (!checkRateLimit(`business-inquiry:${visitorAddress}`, INQUIRY_LIMIT, INQUIRY_WINDOW_MS)) {
    return NextResponse.json(
      {
        message:
          locale === 'zh'
            ? '送出次數太多，請稍候再試，或直接聯絡商家。'
            : 'Too many messages. Please wait a few minutes, or contact the business directly.',
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = isPublicIntakeOnly() ? await readJsonObject(request) : await request.json();
    if (isPublicIntakeOnly() && !body) throw new Error('Invalid form');
  } catch {
    return NextResponse.json(
      { message: locale === 'zh' ? '無法讀取表單內容。' : 'Unable to read the form.' },
      { status: 400 }
    );
  }

  const honeypot = (body as Record<string, unknown> | null)?.[INQUIRY_HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    if (isPublicIntakeOnly()) return unsavedIntakeMessage(locale);
    // Preserve the ordinary site's silent bot response.
    return NextResponse.json({ message: successMessage(locale) });
  }

  try {
    const inquiry = parseBusinessInquiryInput(body, locale);
    await submitBusinessInquiry(inquiry);
    const metrics = (body as Record<string, unknown>).metrics;
    if (!isPublicIntakeOnly() && isMetricContext(metrics)) {
      await recordDirectoryMetric(request, 'inquiry_saved', { ...metrics, locale, surface: 'listing' });
    }
    return NextResponse.json({ message: successMessage(locale) });
  } catch (error) {
    if (error instanceof BusinessLeadError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }

    return NextResponse.json(
      {
        message:
          locale === 'zh' ? '目前無法送出訊息，請稍後再試。' : 'Unable to send your message right now. Please try again.',
      },
      { status: 500 }
    );
  }
}
