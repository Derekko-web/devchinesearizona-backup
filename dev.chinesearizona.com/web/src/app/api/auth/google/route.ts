import { NextRequest, NextResponse } from 'next/server';

import { buildAuthPath, buildGoogleAuthPath } from '@/lib/auth';
import { authLoginOptions } from '@/lib/auth-login-options';
import { resolveLocale } from '@/lib/i18n';
import { getRequestBaseUrl } from '@/lib/request-url';

export async function GET(request: NextRequest) {
  const baseUrl = getRequestBaseUrl(request);
  const locale = resolveLocale(request.nextUrl.searchParams.get('locale') ?? undefined);
  const nextPath = request.nextUrl.searchParams.get('next');

  const path = authLoginOptions().googleLogin ? buildGoogleAuthPath : buildAuthPath;
  return NextResponse.redirect(new URL(path(locale, nextPath), baseUrl), {
    status: 303,
  });
}
