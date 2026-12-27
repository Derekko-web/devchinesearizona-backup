import { resolvePostAuthPath, buildResetPasswordPath } from '@/lib/auth';
import { localeFromPath } from '@/lib/routing';
import type { Locale } from '@/lib/types';

export type EmailLink = {
  type: 'signup' | 'recovery';
  token: string;
  locale: Locale;
  destination: string;
};

// A fragment keeps the single-use value out of HTTP requests, server logs
// and referrers. The return address is never trusted as a redirect target.
export function readEmailLink(fragment: string, origin: string): EmailLink | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const type = params.get('type');
  const token = params.get('token_hash');
  if ((type !== 'signup' && type !== 'recovery') || !token ||
      !/^[a-zA-Z0-9_-]{30,256}$/.test(token) || params.getAll('token_hash').length !== 1 ||
      params.getAll('type').length !== 1) return null;
  try {
    const target = new URL(params.get('to') || '/', origin);
    if (target.origin !== origin || target.username || target.password) return null;
    const locale = localeFromPath(target.pathname);
    if (type === 'recovery') {
      const reset = new URL(buildResetPasswordPath(locale, target.searchParams.get('next')), origin);
      reset.searchParams.set('type', 'recovery');
      return { type, token, locale, destination: reset.pathname + reset.search };
    }
    const requested = /^\/(?:zh\/)?auth\/(join|login)$/.test(target.pathname)
      ? target.searchParams.get('next') : target.pathname + target.search;
    return { type, token, locale, destination: resolvePostAuthPath(locale, requested) };
  } catch {
    return null;
  }
}
