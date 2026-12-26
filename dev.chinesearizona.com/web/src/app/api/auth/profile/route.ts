import { NextRequest, NextResponse } from 'next/server';

import { authLoginOptions } from '@/lib/auth-login-options';
import { readJsonObject } from '@/lib/bounded-json';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { parseProfileChange, updateProfile } from '@/lib/profile-update';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress, getRequestBaseUrl } from '@/lib/request-url';
import { getServerAuthFromRequest, writeSessionCookies } from '@/lib/server-auth';
import { authApiOrigin, getSupabasePublicKey } from '@/lib/supabase';

const status = {
  saved: 200, invalid: 400, session: 401, forbidden: 403, taken: 409,
  rejected: 422, rate: 429, partial: 502, unavailable: 503, mail: 503,
};
function reply(result: keyof typeof status) {
  return NextResponse.json({ result }, { status: status[result], headers: { 'cache-control': 'private, no-store' } });
}

export async function PATCH(request: NextRequest) {
  const mode = process.env.DIRECTORY_SOURCE;
  if (isReadOnlyDirectory() || (mode && mode !== 'database' && mode !== 'local')) return reply('unavailable');
  if (request.headers.get('origin') !== getRequestBaseUrl(request) || request.headers.has('authorization')) {
    return reply('forbidden');
  }
  const origin = authApiOrigin()?.replace(/\/+$/, '');
  const publicKey = getSupabasePublicKey();
  if (!origin || !publicKey) return reply('unavailable');
  if (!checkRateLimit('profile:' + getClientAddress(request), 20, 60_000)) return reply('rate');
  const change = parseProfileChange(await readJsonObject(request));
  if (!change) return reply('invalid');
  if (change.action === 'email' && !authLoginOptions().emailDelivery) return reply('mail');

  const auth = await getServerAuthFromRequest(request);
  if (!auth.user || !auth.accessToken) return reply('session');
  // The page identity is a precondition for stale tabs. Only the verified
  // cookie session chooses the row and the account to update.
  if (request.headers.get('x-account-id') !== auth.user.id) return reply('forbidden');
  const result = await updateProfile({
    origin, publicKey, token: auth.accessToken, userId: auth.user.id,
  }, change).catch(() => 'unavailable' as const);
  const response = reply(result);
  if (auth.didRefresh && auth.session) writeSessionCookies(response, auth.session);
  return response;
}
