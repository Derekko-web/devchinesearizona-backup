import { NextRequest, NextResponse } from 'next/server';

import { intakePaused, intakePostDenied, savedForReview, unsavedIntakeMessage } from '@/app/api/public-intake';
import {
  AdvertiseInquiryError,
  parseAdvertiseInquiryInput,
  parseContactMessageInput,
  submitAdvertiseInquiry,
} from '@/lib/advertise-inquiries';
import { INQUIRY_HONEYPOT_FIELD } from '@/lib/business-inquiry-fields';
import { readJsonObject } from '@/lib/bounded-json';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';
import { resolveSiteProfileFromRequestHosts } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

// Same limits as the listing inquiry route.
const INQUIRY_LIMIT = 5;
const INQUIRY_WINDOW_MS = 10 * 60_000;

function successMessage(locale: Locale, kind: 'advertise' | 'contact' = 'advertise') {
  if (isPublicIntakeOnly()) return savedForReview(locale);
  if (kind === 'contact') {
    return locale === 'zh'
      ? '謝謝！我們已收到你的訊息，會透過你留下的 Email 或電話回覆你。'
      : 'Thank you! We have your message and will reply using the email or phone number you gave us.';
  }

  return locale === 'zh'
    ? '謝謝！我們已收到你的訊息，會在一個工作天內透過你留下的 Email、電話或微信回覆你。'
    : 'Thank you! We have your message and will reply within one business day, using the email, phone or WeChat you gave us.';
}

// Advertising inquiries from /advertise (#474). Saved on our side, so they no
// longer depend on the visitor's email app or on a mailbox that can't receive.
// General messages from the /contact form (#541) come here too, with
// `kind: 'contact'`, so they share the same storage, rate limit and bot field.
export async function POST(request: NextRequest) {
  const denied = intakePostDenied(request, '/api/advertise/inquiries');
  if (denied) return denied;
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const visitorAddress = getClientAddress(request);

  if (!checkRateLimit(`advertise-inquiry:${visitorAddress}`, INQUIRY_LIMIT, INQUIRY_WINDOW_MS)) {
    return NextResponse.json(
      {
        message:
          locale === 'zh'
            ? '送出次數太多，請稍候幾分鐘再試。'
            : 'Too many messages. Please wait a few minutes and try again.',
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

  const record = body as Record<string, unknown> | null;
  if (isPublicIntakeOnly() && record?.kind !== 'contact') return intakePaused();
  const kind = record?.kind === 'contact' ? 'contact' : 'advertise';
  const honeypot = record?.[INQUIRY_HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    if (isPublicIntakeOnly()) return unsavedIntakeMessage(locale);
    // Preserve the ordinary site's silent bot response.
    return NextResponse.json({ message: successMessage(locale, kind) });
  }

  try {
    const inquiry =
      kind === 'contact' ? parseContactMessageInput(body, locale) : parseAdvertiseInquiryInput(body, locale);
    const site = resolveSiteProfileFromRequestHosts({
      host: request.headers.get('host'),
      forwardedHost: request.headers.get('x-forwarded-host'),
    });
    await submitAdvertiseInquiry({ inquiry, locale, site });
    return NextResponse.json({ message: successMessage(locale, kind) });
  } catch (error) {
    if (error instanceof AdvertiseInquiryError) {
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
