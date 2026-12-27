import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

import { authMailUnavailable, buildAuthCompleteUrl, buildJoinPath, buildPostAuthRedirectUrl, pendingSignupMessage, sanitizeAuthRedirect } from '@/lib/auth';
import { authLoginOptions } from '@/lib/auth-login-options';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress, getRequestBaseUrl } from '@/lib/request-url';
import { writeSessionCookies } from '@/lib/server-auth';
import { getSupabasePublicKey, isSupabaseConfigured } from '@/lib/supabase';

function buildAuthRedirectUrl(
  baseUrl: string,
  locale: ReturnType<typeof resolveLocale>,
  options: {
    emailError?: string;
    nextPath?: string | null;
    message?: string;
    passwordError?: string;
    tone?: 'success' | 'error' | 'info';
  }
) {
  const authUrl = new URL(buildJoinPath(locale), baseUrl);
  const nextPath = sanitizeAuthRedirect(options.nextPath);

  if (nextPath) {
    authUrl.searchParams.set('next', nextPath);
  }

  if (options.message) {
    authUrl.searchParams.set('message', options.message);
  }

  if (options.emailError) {
    authUrl.searchParams.set('email_error', options.emailError);
  }

  if (options.passwordError) {
    authUrl.searchParams.set('password_error', options.passwordError);
  }

  if (options.tone) {
    authUrl.searchParams.set('tone', options.tone);
  }

  return authUrl;
}

function redirectToAuth(authUrl: URL) {
  return NextResponse.redirect(authUrl, { status: 303 });
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const baseUrl = getRequestBaseUrl(request);
  const locale = resolveLocale(String(formData.get('locale') ?? '') || undefined);
  const nextPath = String(formData.get('next') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const fullName = String(formData.get('fullName') ?? '').trim();

  const options = authLoginOptions();
  const fail = (message: string) => redirectToAuth(
    buildAuthRedirectUrl(baseUrl, locale, { nextPath, message, tone: 'error' })
  );
  if (!options.emailDelivery || !isSupabaseConfigured()) return fail(authMailUnavailable(locale));
  if (!checkRateLimit('auth-mail-signup:' + getClientAddress(request), 5, 600_000)) {
    return fail(locale === 'zh' ? '請稍等幾分鐘再試。' : 'Wait a few minutes before trying again.');
  }

  const resend = formData.get('intent') === 'resend';
  if (!email || (!password && !resend)) {
    return redirectToAuth(
      buildAuthRedirectUrl(baseUrl, locale, {
        nextPath,
        emailError: !email ? (locale === 'zh' ? '請輸入 email。' : 'Enter an email.') : undefined,
        passwordError: !password && !resend ? (locale === 'zh' ? '請輸入密碼。' : 'Enter a password.') : undefined,
      })
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return fail(locale === 'zh' ? '請輸入有效的 Email。' : 'Enter a valid email.');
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

  const emailRedirectTo = buildAuthCompleteUrl(baseUrl, locale, 'join', nextPath);

  if (resend) {
    const { error } = await supabase.auth.resend({
      type: 'signup', email, options: { emailRedirectTo },
    }).catch(() => ({ error: { status: 503 } }));
    // Do not reveal whether this address already has an account.
    if (error && (!error.status || error.status >= 500 || error.status === 429)) {
      return fail(locale === 'zh' ? '無法確認重新寄送，請稍後再試。' : 'Could not confirm the resend request. Try again shortly.');
    }
    return redirectToAuth(buildAuthRedirectUrl(baseUrl, locale, {
      nextPath, message: pendingSignupMessage(locale, options.googleLogin), tone: 'info',
    }));
  }

  const result = await supabase.auth
    .signUp({
      email,
      password,
      options: {
        emailRedirectTo: emailRedirectTo.toString(),
        data: fullName ? { full_name: fullName } : undefined,
      },
    })
    .catch((error: unknown) => ({ data: { session: null, user: null }, error }));
  const { data, error } = result;

  if (error || !data?.user) {
    return fail(locale === 'zh'
      ? '無法確認註冊申請，請檢查信箱和密碼後再試。'
      : 'Could not confirm your sign-up request. Check your email and password and try again.');
  }

  if (data.session) {
    const response = NextResponse.redirect(
      new URL(buildPostAuthRedirectUrl(baseUrl, locale, nextPath)),
      { status: 303 }
    );
    writeSessionCookies(response, data.session);
    return response;
  }

  return redirectToAuth(
    buildAuthRedirectUrl(baseUrl, locale, {
      nextPath,
      message:
        data.user.email_confirmed_at
          ? locale === 'zh'
            ? '帳號已建立。請用同一組 email 與密碼登入。'
            : 'Account created. Log in with the same email and password to continue.'
          : pendingSignupMessage(locale, options.googleLogin),
      tone: 'success',
    })
  );
}
