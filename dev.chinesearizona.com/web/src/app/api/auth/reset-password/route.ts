import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

import { authMailUnavailable, buildResetPasswordPath, pendingResetMessage } from '@/lib/auth';
import { authLoginOptions } from '@/lib/auth-login-options';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress, getRequestBaseUrl } from '@/lib/request-url';
import { getSupabasePublicKey, isSupabaseConfigured } from '@/lib/supabase';

function buildResetPasswordRedirectUrl(
  baseUrl: string,
  locale: ReturnType<typeof resolveLocale>,
  options: {
    emailError?: string;
    message?: string;
    nextPath?: string | null;
    tone?: 'success' | 'error' | 'info';
  }
) {
  const authUrl = new URL(buildResetPasswordPath(locale, options.nextPath), baseUrl);

  if (options.message) {
    authUrl.searchParams.set('message', options.message);
  }

  if (options.emailError) {
    authUrl.searchParams.set('email_error', options.emailError);
  }

  if (options.tone) {
    authUrl.searchParams.set('tone', options.tone);
  }

  return authUrl;
}

function redirectToResetPassword(authUrl: URL) {
  return NextResponse.redirect(authUrl, { status: 303 });
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const baseUrl = getRequestBaseUrl(request);
  const locale = resolveLocale(String(formData.get('locale') ?? '') || undefined);
  const nextPath = String(formData.get('next') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();

  const options = authLoginOptions();
  const fail = (message: string) => redirectToResetPassword(
    buildResetPasswordRedirectUrl(baseUrl, locale, { nextPath, message, tone: 'error' })
  );
  if (!options.emailDelivery || !isSupabaseConfigured()) return fail(authMailUnavailable(locale));
  if (!checkRateLimit('auth-mail-reset:' + getClientAddress(request), 5, 600_000)) {
    return fail(locale === 'zh' ? '請稍等幾分鐘再試。' : 'Wait a few minutes before trying again.');
  }

  if (!email) {
    return redirectToResetPassword(
      buildResetPasswordRedirectUrl(baseUrl, locale, {
        nextPath,
        emailError: locale === 'zh' ? '請輸入 email。' : 'Enter an email.',
      })
    );
  }

  if (!isValidEmail(email)) {
    return redirectToResetPassword(
      buildResetPasswordRedirectUrl(baseUrl, locale, {
        nextPath,
        emailError: locale === 'zh' ? '請輸入有效的 email。' : 'Enter a valid email.',
      })
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_AUTH_ORIGIN ?? process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    getSupabasePublicKey() as string,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );

  const { error } = await supabase.auth
    .resetPasswordForEmail(email, {
      redirectTo: new URL(buildResetPasswordPath(locale, nextPath), baseUrl).toString(),
    })
    .catch((error: unknown) => ({ error }));

  if (error) {
    return fail(locale === 'zh'
      ? '目前無法確認重設申請，請稍後再試。'
      : 'We could not confirm the reset request. Please try again shortly.');
  }
  return redirectToResetPassword(
    buildResetPasswordRedirectUrl(baseUrl, locale, {
      nextPath, message: pendingResetMessage(locale), tone: 'info',
    })
  );
}
