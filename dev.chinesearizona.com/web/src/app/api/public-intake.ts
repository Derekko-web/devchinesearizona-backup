import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';

import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { pausedAdvertising } from '@/lib/paused-advertising';
import { correctionEmailNotice, intakeEmailNotice, intakeNoticeHeader, intakeNoticeVersion } from '@/lib/public-intake-notice';
import { resolveSiteProfileFromHost } from '@/lib/site-config';
import type { Locale } from '@/lib/types';

const intakeRoutes = [
  '/api/directory/corrections',
  '/api/directory/inquiries',
  '/api/advertise/inquiries',
] as const;

const pausedHeaders = { 'Cache-Control': 'private, no-store', 'Retry-After': '120', 'Referrer-Policy': 'no-referrer' };

export function intakePaused(head = false) {
  if (head) return new NextResponse(null, { status: 503, headers: pausedHeaders });
  return NextResponse.json(
    { ok: false, message: 'This service is temporarily paused. 此服務暫停開放。' },
    { status: 503, headers: pausedHeaders }
  );
}

export function pausedPage(zh: boolean, head: boolean, option?: 'suggest' | 'question') {
  const title = option === 'question' ? pausedAdvertising[zh ? 'zh' : 'en'].title
    : zh ? '帳號與商家更新暫停服務' : 'Accounts and listing changes are paused';
  const link = zh ? '搜尋商家' : 'Browse businesses';
  const prefix = zh ? '/zh' : '';
  let alternative = '';
  if (option === 'suggest') {
    alternative = '<p>' + (zh ? '你仍可推薦商家，供編輯查核。送出建議不會自動刊登或認領商家。'
      : 'You can still recommend a business for editorial review. A suggestion does not publish or claim a listing.') +
      '</p><a class="action" href="' + prefix + '/contact?topic=listing">' + (zh ? '推薦商家' : 'Suggest a business') + ' →</a>';
  } else if (option === 'question') {
    const { note, action } = pausedAdvertising[zh ? 'zh' : 'en'];
    alternative = `<p>${note}</p><a class="action" href="${prefix}/contact#contact-message">${action} →</a>`;
  }
  const html = `<!doctype html><html lang="${zh ? 'zh-Hant-TW' : 'en'}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Chinese Arizona</title>
    <style>body{font:1.1rem/1.6 system-ui;margin:10vh auto;padding:1.5rem;max-width:38rem;background:#fbf6ee;color:#312720}
    h1{font:600 clamp(2rem,6vw,3rem)/1.1 Georgia,serif}a{display:inline-block;padding:12px 0;color:#95241d}
    .action{padding:12px 16px;margin:0 20px 8px 0;border-radius:9px;background:#9f3226;color:white;text-decoration:none;font-weight:600}</style>
    </head><body><main>Chinese Arizona<h1>${title}</h1>${alternative}<a href="${prefix}/business">${link} →</a></main></body></html>`;
  return new NextResponse(head ? null : html, {
    status: 503, headers: { ...pausedHeaders, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

// Browser autofill can populate a hidden field. A non-success response keeps
// the visible fields intact and avoids a receipt for a message never stored.
export function unsavedIntakeMessage(locale: Locale) {
  return NextResponse.json({
    message: locale === 'zh'
      ? '訊息未儲存。請關閉自動填寫功能後再試一次。'
      : 'Message not saved. Please try again without autofill.',
  }, { status: 400 });
}

export function savedForReview(locale: Locale, kind: 'message' | 'correction' = 'message') {
  const notice = kind === 'correction' ? correctionEmailNotice[locale] : intakeEmailNotice[locale];
  return locale === 'zh' ? `已儲存，待工作人員查閱。${notice}` : `Saved for review. ${notice}`;
}

// Require the configured Arizona origin even behind a TLS-terminating proxy.
// Check the request again at the handler so rewrites cannot expand the allowlist.
export function intakePostDenied(request: NextRequest, expected?: typeof intakeRoutes[number]) {
  if (!isPublicIntakeOnly()) return;
  const { headers, nextUrl } = request;
  if (request.method !== 'POST' || !intakeRoutes.some((path) => path === nextUrl.pathname) ||
      (expected && nextUrl.pathname !== expected) || headers.has('next-action')) return intakePaused();

  const origin = headers.get('origin');
  const host = (headers.get('host') ?? nextUrl.host).toLowerCase();
  const forwarded = headers.get('x-forwarded-host')?.toLowerCase();
  const fetchSite = headers.get('sec-fetch-site');
  let trusted: URL;
  try {
    trusted = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '');
  } catch {
    return intakePaused();
  }
  if (trusted.origin !== origin || trusted.host !== host || (forwarded !== undefined && forwarded !== host) ||
      (trusted.protocol !== 'https:' && !(trusted.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(trusted.hostname))) ||
      resolveSiteProfileFromHost(host).key !== 'arizona' || (fetchSite !== null && fetchSite !== 'same-origin')) {
    return NextResponse.json({ message: 'Please use the form on this site. 請使用本站表單。' }, { status: 403 });
  }
  if (!/^application\/json(?:;\s*charset=(?:"utf-8"|utf-8))?$/i.test(headers.get('content-type') ?? '')) {
    return NextResponse.json({ message: 'Expected JSON. 請使用 JSON。' }, { status: 415 });
  }
  if (headers.get(intakeNoticeHeader) !== intakeNoticeVersion) {
    return NextResponse.json({
      message: headers.get('x-locale') === 'zh'
        ? '訊息未儲存。請先複製填寫的內容，再重新載入頁面，閱讀更新後的隱私說明，再決定是否送出。'
        : 'Message not saved. Copy your message, reload the page and read the updated privacy notice before deciding whether to send it again.',
    }, { status: 409 });
  }
}
