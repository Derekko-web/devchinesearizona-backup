import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';

import { isPublicIntakeOnly } from '@/lib/directory-mode';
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

export function pausedPage(zh: boolean, head: boolean) {
  const title = zh ? '帳號與商家更新暫停服務' : 'Accounts and listing changes are paused';
  const link = zh ? '搜尋商家' : 'Browse businesses';
  const html = `<!doctype html><html lang="${zh ? 'zh-Hant-TW' : 'en'}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Chinese Arizona</title>
    <style>body{font:1.1rem/1.6 system-ui;margin:10vh auto;padding:2rem;max-width:38rem;background:#fbf6ee;color:#312720}a{color:#95241d}</style>
    </head><body><main>Chinese Arizona<h1>${title}</h1><a href="${zh ? '/zh' : ''}/business">${link} →</a></main></body></html>`;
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

export function savedForReview(locale: Locale) {
  return locale === 'zh'
    ? '已儲存，待工作人員查閱。系統不會自動發信，也不保證回覆。'
    : 'Saved for review. There is no automatic email or guaranteed reply.';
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
}
