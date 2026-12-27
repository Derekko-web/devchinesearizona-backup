import { appendSearch, withLocale } from '@/lib/routing';
import { locales, type Locale } from '@/lib/types';

export type AuthPageKind = 'login' | 'join';

// Every page under /auth (login, join, reset-password, google, and anything
// added later), with or without a locale prefix. A sign-in page must never be a
// post-auth destination, or each sign-in link would nest the previous one in
// `next` and give crawlers an endless supply of new URLs.
const authPathPattern = new RegExp(`^/(?:(?:${locales.join('|')})/)?auth(?:/|$)`);

function isAuthPath(pathname: string): boolean {
  return authPathPattern.test(pathname);
}

function isLocalAuthHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
}

// Placeholder origin used only to check that a path stays on the same site.
const SAME_SITE_CHECK_ORIGIN = 'https://same-site.invalid';
// Browsers treat backslashes as slashes and drop tabs and newlines, so these
// can turn an innocent-looking path into a link to another host.
const unsafeRedirectCharacters = /[\\\u0000-\u001f\u007f]/;

export function sanitizeAuthRedirect(path?: string | null): string | undefined {
  if (!path || !path.startsWith('/') || path.startsWith('//') || unsafeRedirectCharacters.test(path)) {
    return undefined;
  }

  try {
    if (new URL(path, SAME_SITE_CHECK_ORIGIN).origin !== SAME_SITE_CHECK_ORIGIN) {
      return undefined;
    }
  } catch {
    return undefined;
  }

  return path;
}

export function resolvePostAuthPath(locale: Locale, nextPath?: string | null): string {
  const fallbackPath = withLocale(locale, '/');
  const sanitizedPath = sanitizeAuthRedirect(nextPath);

  if (!sanitizedPath) {
    return fallbackPath;
  }

  const pathname = sanitizedPath.split('?')[0]?.split('#')[0];
  if (isAuthPath(pathname)) {
    return fallbackPath;
  }

  return sanitizedPath;
}

export function buildAuthRoute(locale: Locale, kind: AuthPageKind, nextPath?: string | null): string {
  const authPath = withLocale(locale, `/auth/${kind}`);
  const sanitizedPath = sanitizeAuthRedirect(nextPath);
  const pathname = sanitizedPath?.split('?')[0]?.split('#')[0];

  if (!sanitizedPath || sanitizedPath === authPath || (pathname && isAuthPath(pathname))) {
    return authPath;
  }

  const params = new URLSearchParams({ next: sanitizedPath });
  return `${authPath}?${params.toString()}`;
}

export function buildAuthPath(locale: Locale, nextPath?: string | null): string {
  return buildAuthRoute(locale, 'login', nextPath);
}

export function buildJoinPath(locale: Locale, nextPath?: string | null): string {
  return buildAuthRoute(locale, 'join', nextPath);
}

export function buildResetPasswordPath(locale: Locale, nextPath?: string | null): string {
  const resetPath = withLocale(locale, '/auth/reset-password');
  const sanitizedPath = sanitizeAuthRedirect(nextPath);
  const pathname = sanitizedPath?.split('?')[0]?.split('#')[0];

  if (!sanitizedPath || sanitizedPath === resetPath || (pathname && isAuthPath(pathname))) {
    return resetPath;
  }

  const params = new URLSearchParams({ next: sanitizedPath });
  return `${resetPath}?${params.toString()}`;
}

// Use the same strict local origin check for the browser SDK, server and
// loopback gateway. A stale hosted URL cannot become the account destination.
export function localAuthPublicOrigin() {
  const configured = process.env.NEXT_PUBLIC_AUTH_ORIGIN;
  if (!configured || !process.env.NEXT_PUBLIC_SITE_URL) return null;
  try {
    const url = new URL(configured);
    if (url.origin !== new URL(process.env.NEXT_PUBLIC_SITE_URL).origin || url.pathname !== '/' ||
        url.username || url.password || url.search || url.hash ||
        (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname)))) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function normalizeAuthBaseUrl(baseUrl: string): string {
  const normalizedUrl = new URL(baseUrl);

  if (normalizedUrl.protocol === 'https:' && isLocalAuthHost(normalizedUrl.hostname)) {
    normalizedUrl.protocol = 'http:';
  }

  return normalizedUrl.origin;
}

export function getBrowserAuthBaseUrl(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return normalizeAuthBaseUrl(window.location.origin);
}

export function buildPostAuthRedirectUrl(baseUrl: string, locale: Locale, nextPath?: string | null): string {
  return new URL(resolvePostAuthPath(locale, nextPath), normalizeAuthBaseUrl(baseUrl)).toString();
}

export function buildAuthCompletePath(locale: Locale, kind: AuthPageKind, nextPath?: string | null): string {
  const params = new URLSearchParams({ complete: '1' });
  const resolvedPath = resolvePostAuthPath(locale, nextPath);

  if (resolvedPath) {
    params.set('next', resolvedPath);
  }

  return appendSearch(withLocale(locale, `/auth/${kind}`), params.toString());
}

export function buildAuthCompleteUrl(baseUrl: string, locale: Locale, kind: AuthPageKind, nextPath?: string | null): string {
  return new URL(buildAuthCompletePath(locale, kind, nextPath), normalizeAuthBaseUrl(baseUrl)).toString();
}

export function buildGoogleAuthPath(locale: Locale, nextPath?: string | null): string {
  const params = new URLSearchParams();
  const resolvedPath = resolvePostAuthPath(locale, nextPath);

  if (resolvedPath) {
    params.set('next', resolvedPath);
  }

  return appendSearch(withLocale(locale, '/auth/google'), params.toString());
}

export function buildAuthCallbackPath(locale: Locale, nextPath?: string | null): string {
  const params = new URLSearchParams({ locale });
  const resolvedPath = resolvePostAuthPath(locale, nextPath);

  if (resolvedPath) {
    params.set('next', resolvedPath);
  }

  return `/api/auth/callback?${params.toString()}`;
}

export function buildAuthCallbackUrl(baseUrl: string, locale: Locale, nextPath?: string | null): string {
  return new URL(buildAuthCallbackPath(locale, nextPath), normalizeAuthBaseUrl(baseUrl)).toString();
}

// Shown after an email sign-up that still needs the confirmation link (#471).
// Confirmation emails may not reach every inbox, so it says what to do next.
// The signup API route uses the same wording for the no-JavaScript fallback.
export function pendingSignupMessage(locale: Locale, googleLogin = true): string {
  const text = locale === 'zh'
    ? '請查看信箱並點選確認連結。若幾分鐘後仍未收到，請查看垃圾郵件匣或重新申請確認信。已有帳號可直接登入。'
    : 'Check your inbox for a confirmation link. If it has not arrived after a few minutes, check your spam folder or request another link. Already registered? Sign in.';
  if (!googleLogin) return text;
  return text + (locale === 'zh'
    ? '也可以選擇「使用 Google 繼續」，不需等待確認信。'
    : ' You can also use Continue with Google without waiting for email.');
}

export function pendingResetMessage(locale: Locale): string {
  return locale === 'zh'
    ? '若這個信箱可用於重設密碼，請查看信箱和垃圾郵件匣中的重設連結。幾分鐘後仍未收到，請再試一次。'
    : 'If this account supports password recovery, check your inbox and spam folder for a reset link. Try again in a few minutes if it does not arrive.';
}

export function authMailUnavailable(locale: Locale): string {
  return locale === 'zh'
    ? '目前暫停寄送註冊確認信和密碼重設信。已有密碼的帳號仍可登入。'
    : 'Email sign-up and password reset are temporarily unavailable. Existing accounts can still sign in with a password.';
}
