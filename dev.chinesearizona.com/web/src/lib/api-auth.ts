import type { Session, User } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { ensureProfileForAuthUser, type AppProfileRow } from '@/lib/profile-auth';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  getServerAuthFromRequest,
  readAuthTokensFromRequest,
  resolveServerAuthTokens,
  writeSessionCookies,
} from '@/lib/server-auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { Locale } from '@/lib/types';

type RequireApiUserResult =
  | {
      response: NextResponse;
      profile: null;
      sessionToPersist: null;
      user: null;
      accessToken: null;
    }
  | {
      profile: AppProfileRow | null;
      response: null;
      sessionToPersist: Session | null;
      user: User;
      // The exact access token Supabase validated for `user` (a Bearer token,
      // the cookie token, or the refreshed session's token). Code that reads
      // claims from the token, such as how the user signed in, must use this
      // and never re-read the request (#537).
      accessToken: string;
    };

function authRequiredMessage(locale: Locale, actionLabel?: string): string {
  if (locale === 'zh') {
    return actionLabel
      ? `請先登入，再${actionLabel}。`
      : '請先登入，再繼續這個操作。';
  }

  return actionLabel
    ? `Please log in to ${actionLabel}.`
    : 'Please log in before continuing.';
}

function readBearerToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization')?.trim();
  if (!authorization || !authorization.toLowerCase().startsWith('bearer ')) {
    return null;
  }

  const token = authorization.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function requireApiUser(
  request: NextRequest,
  locale: Locale,
  actionLabel?: string
): Promise<RequireApiUserResult> {
  if (!isSupabaseConfigured()) {
    return {
      response: NextResponse.json(
        {
          message:
            locale === 'zh'
              ? '尚未設定登入環境，暫時無法完成這個帳號操作。'
              : 'Auth is not configured yet, so this account action is temporarily unavailable.',
        },
        { status: 503 }
      ),
      profile: null,
      sessionToPersist: null,
      user: null,
      accessToken: null,
    };
  }

  const accessToken = readBearerToken(request) ?? readAuthTokensFromRequest(request).accessToken ?? null;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value?.trim() || null;
  const hasAccessCookie = Boolean(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value?.trim());
  if (!accessToken && !hasAccessCookie && !refreshToken) {
    return {
      response: NextResponse.json(
        {
          message: authRequiredMessage(locale, actionLabel),
        },
        { status: 401 }
      ),
      profile: null,
      sessionToPersist: null,
      user: null,
      accessToken: null,
    };
  }

  // A Bearer token is validated as itself; the cookie path is unchanged.
  const bearerToken = readBearerToken(request);
  const bearerAuth = bearerToken ? await resolveServerAuthTokens({ accessToken: bearerToken }) : null;
  const auth = bearerAuth?.user ? bearerAuth : await getServerAuthFromRequest(request);
  if (!auth.user || !auth.accessToken) {
    return {
      response: NextResponse.json(
        {
          message: authRequiredMessage(locale, actionLabel),
        },
        { status: 401 }
      ),
      profile: null,
      sessionToPersist: null,
      user: null,
      accessToken: null,
    };
  }

  const profile = await ensureProfileForAuthUser(auth.user);

  return {
    profile,
    response: null,
    sessionToPersist: auth.didRefresh ? auth.session : null,
    user: auth.user,
    accessToken: auth.accessToken,
  };
}

export function withApiAuthSession<T extends NextResponse>(
  response: T,
  auth: { sessionToPersist: Session | null }
): T {
  if (auth.sessionToPersist) {
    writeSessionCookies(response, auth.sessionToPersist);
  }

  return response;
}
