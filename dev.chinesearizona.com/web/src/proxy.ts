import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { intakePaused, intakePostDenied, pausedPage } from '@/app/api/public-intake';
import { isPublicIntakeOnly } from '@/lib/directory-mode';
import { directoryUnavailable } from '@/lib/directory-availability';
import { isNewsletterUnsubscribePath } from '@/lib/newsletter-fields';
import { localeFromPath, PAGE_LOCALE_HEADER } from '@/lib/routing';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, getServerAuthFromRequest, writeSessionCookies } from '@/lib/server-auth';
import { resolveSiteProfileFromHost, resolveSiteProfileFromRequestHosts, shouldNoIndexSiteProfile } from '@/lib/site-config';

const apexHost = 'chinesearizona.com';
const redirectHosts = new Set(['www.chinesearizona.com']);
const apexRedirectBypassPaths = new Set(['/ads.txt']);
// Mutations use route handlers here; synthetic action headers only create noisy Next runtime errors.
const serverActionHeader = 'next-action';
const noIndexHeader = 'X-Robots-Tag';
const noIndexHeaderValue = 'noindex, nofollow';

function normalizeHost(host?: string | null): string | null {
  if (!host) {
    return null;
  }

  return host.toLowerCase().split(':', 1)[0] ?? null;
}

export function shouldRedirectToApex(host?: string | null): boolean {
  const normalizedHost = normalizeHost(host);
  return normalizedHost ? redirectHosts.has(normalizedHost) : false;
}

export function shouldBypassApexRedirect(pathname?: string | null): boolean {
  return pathname ? apexRedirectBypassPaths.has(pathname) : false;
}

export function shouldRejectServerActionRequest(request: Pick<NextRequest, 'headers' | 'method'>): boolean {
  return request.method === 'POST' && request.headers.has(serverActionHeader);
}

// "/en" or "/en/business?x" -> "/" or "/business?x". English pages are served
// at the unprefixed URL; the /en copies only split ranking signals.
export function englishCanonicalPath(pathname?: string | null): string | null {
  if (!pathname || (pathname !== '/en' && !pathname.startsWith('/en/'))) {
    return null;
  }

  return pathname.slice(3) || '/';
}

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(',')[0]?.trim();
  return first ? first : null;
}

// Traefik terminates TLS and nginx passes the Host header through, so the
// app itself sees plain http; redirects must use the public scheme and host.
function publicRequestOrigin(request: Pick<NextRequest, 'headers' | 'nextUrl'>): string {
  const protocol =
    firstHeaderValue(request.headers.get('x-forwarded-proto')) ?? request.nextUrl.protocol.replace(/:$/, '');
  const host = firstHeaderValue(request.headers.get('host')) ?? request.nextUrl.host;
  return `${protocol}://${host}`;
}

// Tells the root layout the page language, so <html lang> is right in the
// server HTML crawlers read. Always overwritten, never taken from the client.
function nextWithPageLocale(request: NextRequest): NextResponse {
  const headers = new Headers(request.headers);
  if (isPublicIntakeOnly()) {
    // Never use a visitor's legacy account session on this public service.
    headers.delete('authorization');
    headers.delete('cookie');
  }
  headers.set(PAGE_LOCALE_HEADER, localeFromPath(request.nextUrl.pathname));
  const accountPage = /^\/(?:zh\/)?auth(?:\/|$)/.test(request.nextUrl.pathname) ||
    isNewsletterUnsubscribePath(request.nextUrl.pathname);
  headers.set('x-account-page', accountPage ? '1' : '0');
  const response = NextResponse.next({ request: { headers } });
  if (accountPage) {
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
}

// A server-form login can have only HTTP-only cookies. Refresh it here
// once the short-lived cookie expires, preserving the original dashboard URL.
async function nextWithAccountSession(request: NextRequest) {
  if (request.method !== 'GET' || !/^\/(?:zh\/)?(?:dashboard|admin)(?:\/|$)/.test(request.nextUrl.pathname) ||
      !request.cookies.has(REFRESH_TOKEN_COOKIE) || request.cookies.has(ACCESS_TOKEN_COOKIE)) {
    return nextWithPageLocale(request);
  }

  const auth = await getServerAuthFromRequest(request);
  if (!auth.user || !auth.didRefresh || !auth.session) return nextWithPageLocale(request);
  request.cookies.set(ACCESS_TOKEN_COOKIE, auth.session.access_token);
  request.cookies.set(REFRESH_TOKEN_COOKIE, auth.session.refresh_token);
  const response = nextWithPageLocale(request);
  writeSessionCookies(response, auth.session);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export function shouldEmitNoIndexHeader(host?: string | null): boolean {
  return shouldNoIndexSiteProfile(resolveSiteProfileFromHost(host));
}

function withNoIndexHeader(response: NextResponse, host?: string | null): NextResponse {
  if (shouldEmitNoIndexHeader(host)) {
    response.headers.set(noIndexHeader, noIndexHeaderValue);
  }

  return response;
}

const pausedSections = new Set([
  'account', 'accounts', 'account-mail', 'admin', 'auth', 'login', 'signup', 'logout', 'dashboard',
  'profile', 'add-business', 'advertise', 'ads', 'claim', 'claims', 'business-claims', 'newsletter',
  'report', 'reports', 'shop', 'checkout', 'billing', 'payment', 'payments',
]);

// Keep private pages, API reads and all other writes out of the application,
// including when reached by a localized alias or a direct navigation.
function intakeDenied(request: NextRequest) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return intakePostDenied(request);
  if (request.nextUrl.pathname === '/api/health') return;
  const head = request.method === 'HEAD';
  let path: string;
  try {
    path = decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return intakePaused(head);
  }
  if (/[\\%]/.test(path) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return intakePaused(head);
  const unprefixed = path.replace(/^(?:\/(?:en|zh(?:-tw)?)(?=\/|$))+/i, '');
  const section = unprefixed.split('/').find(Boolean)?.toLowerCase().replace(/\.rsc$/, '');
  if (section === 'api') return intakePaused(head);
  if (section && pausedSections.has(section)) {
    const arizona = resolveSiteProfileFromRequestHosts({
      host: request.headers.get('host'), forwardedHost: request.headers.get('x-forwarded-host'),
    }).key === 'arizona';
    const option = section === 'add-business' ? 'suggest'
      : /^\/advertise\/?$/i.test(unprefixed) ? 'question' : undefined;
    return pausedPage(/^\/zh(?:-tw)?(?:\/|$)/i.test(path), head, arizona ? option : undefined);
  }
}

export async function proxy(request: NextRequest) {
  if (shouldRejectServerActionRequest(request)) {
    return new NextResponse(null, { status: 400 });
  }

  if (isPublicIntakeOnly()) {
    const denied = intakeDenied(request);
    if (denied) return denied;
  }

  const requestHost = request.headers.get('host');
  const host = normalizeHost(requestHost);
  const englishPath = englishCanonicalPath(request.nextUrl.pathname);

  if (!shouldRedirectToApex(host) || shouldBypassApexRedirect(request.nextUrl.pathname)) {
    if (englishPath) {
      const targetUrl = new URL(`${englishPath}${request.nextUrl.search}`, publicRequestOrigin(request));
      return withNoIndexHeader(NextResponse.redirect(targetUrl, 308), requestHost);
    }

    const site = resolveSiteProfileFromRequestHosts({
      host: requestHost, forwardedHost: request.headers.get('x-forwarded-host'),
    });
    if (site.key === 'arizona') {
      const unavailable = await directoryUnavailable(request.nextUrl.pathname, request.method);
      if (unavailable) return withNoIndexHeader(unavailable, requestHost);
    }
    return withNoIndexHeader(isPublicIntakeOnly() ? nextWithPageLocale(request) : await nextWithAccountSession(request), requestHost);
  }

  const targetUrl = request.nextUrl.clone();
  targetUrl.protocol = 'https';
  targetUrl.hostname = apexHost;
  targetUrl.port = '';
  if (englishPath) {
    targetUrl.pathname = englishPath;
  }

  return NextResponse.redirect(targetUrl, 308);
}

export const config = {
  matcher: '/:path*',
};
