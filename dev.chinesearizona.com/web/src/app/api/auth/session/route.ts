import { NextRequest, NextResponse } from 'next/server';

import { readJsonObject } from '@/lib/bounded-json';
import { getRequestBaseUrl } from '@/lib/request-url';

import {
  clearSessionCookies,
  getServerAuthFromRequest,
  readAuthTokensFromRequest,
  resolveServerAuthTokens,
  writeSessionCookies,
} from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  const tokens = readAuthTokensFromRequest(request);
  if (!tokens.accessToken && !tokens.refreshToken) {
    return NextResponse.json({ user: null });
  }

  const auth = await getServerAuthFromRequest(request);
  if (!auth.user) {
    const response = NextResponse.json({ user: null }, { status: 401 });
    clearSessionCookies(response);
    return response;
  }

  const response = NextResponse.json({ user: auth.user });
  if (auth.didRefresh && auth.session) {
    writeSessionCookies(response, auth.session);
  }

  return response;
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== getRequestBaseUrl(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const body = await readJsonObject(request, 16_384);
  if (!body || typeof body.accessToken !== 'string' || !body.accessToken || body.accessToken.length > 4000 ||
      typeof body.refreshToken !== 'string' || !body.refreshToken || body.refreshToken.length > 4000 ||
      (body.expiresIn !== undefined && (typeof body.expiresIn !== 'number' || !Number.isInteger(body.expiresIn) || body.expiresIn <= 0 || body.expiresIn > 86400))) {
    return NextResponse.json({ message: 'Missing session tokens.' }, { status: 400 });
  }

  const { user } = await resolveServerAuthTokens({ accessToken: body.accessToken });
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const response = NextResponse.json({ ok: true });
  writeSessionCookies(response, {
    access_token: body.accessToken,
    refresh_token: body.refreshToken,
    expires_in: body.expiresIn ?? 3600,
    expires_at:
      Math.floor(Date.now() / 1000) + Math.max(60, body.expiresIn ?? 3600),
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response);
  return response;
}
