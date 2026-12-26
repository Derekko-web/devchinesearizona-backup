import 'server-only';

import { NextRequest, NextResponse } from 'next/server';
import { authLoginOptions } from '@/lib/auth-login-options';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

const headers = { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' };
const routes: Record<string, string[]> = {
  'GET': ['user', 'verify', 'authorize', 'callback', 'settings'],
  'POST': ['signup', 'recover', 'resend', 'verify', 'token', 'logout'],
  'PUT': ['user'],
};

function unavailable(status: number) {
  return NextResponse.json({ msg: 'This sign-in option is unavailable.' }, { status, headers });
}

function localOrigin() {
  if (process.env.DIRECTORY_SOURCE !== 'local') return null;
  const port = Number(process.env.LOCAL_AUTH_PORT);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
  return `http://127.0.0.1:${port}`;
}

function publicOrigin() {
  const configured = process.env.NEXT_PUBLIC_AUTH_ORIGIN;
  if (!configured || !process.env.NEXT_PUBLIC_SITE_URL) return null;
  try {
    const url = new URL(configured);
    if (url.origin !== new URL(process.env.NEXT_PUBLIC_SITE_URL).origin || url.pathname !== '/' ||
        (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname)))) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export async function probeLocalAuth() {
  const origin = localOrigin();
  if (!origin || !publicOrigin()) return false;
  try {
    const r = await fetch(origin + '/health', { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(1800) });
    return r.ok && (await r.json()).name === 'GoTrue';
  } catch {
    return false;
  }
}

async function limitedBody(request: NextRequest): Promise<string | undefined> {
  if (!request.body) return;
  const max = 32 * 1024;
  if (Number(request.headers.get('content-length')) > max) throw new Error('Body too large');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new Error('Body too large');
    }
    chunks.push(value);
  }
  if (!size) return;
  const raw = Buffer.concat(chunks).toString('utf8');
  const obj = JSON.parse(raw);
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Invalid body');
  return raw;
}

// This is only the public account API. No admin, SQL, REST, storage, wildcard
// path or user-supplied upstream ever reaches the internal process.
export async function handleLocalAuth(request: NextRequest, endpoint: string) {
  const local = localOrigin();
  const site = publicOrigin();
  if (!local || !site || !routes[request.method]?.includes(endpoint)) return unavailable(404);
  const options = authLoginOptions();
  const isMail = ['signup', 'recover', 'resend'].includes(endpoint);
  const oauth = endpoint === 'authorize' || endpoint === 'callback';
  if ((isMail && !options.emailDelivery) || (oauth && !options.googleLogin)) return unavailable(503);
  const query = request.nextUrl.searchParams;
  if (endpoint === 'authorize' && (query.getAll('provider').length !== 1 || query.get('provider') !== 'google')) return unavailable(400);
  if (endpoint === 'token' && !['password', 'refresh_token', 'pkce'].includes(query.get('grant_type') || '')) return unavailable(400);
  if (request.method !== 'GET' && request.headers.has('origin') && request.headers.get('origin') !== site) return unavailable(403);
  for (const redirect of query.getAll('redirect_to')) {
    try {
      if (new URL(redirect).origin !== site) return unavailable(400);
    } catch { return unavailable(400); }
  }

  if (!checkRateLimit(`local-auth:${endpoint}:${getClientAddress(request)}`, isMail ? 8 : 90, 60_000)) return unavailable(429);

  let body: string | undefined;
  try {
    body = await limitedBody(request);
  } catch {
    return unavailable(400);
  }
  const incoming = new Headers({ 'content-type': 'application/json', 'accept': 'application/json' });
  for (const key of ['authorization', 'x-supabase-api-version']) {
    const value = request.headers.get(key);
    if (value) incoming.set(key, value);
  }
  // Only the public client session token is forwarded. Never send application
  // session cookies, addresses, database credentials or proxy header chains.
  try {
    const response = await fetch(`${local}/${endpoint}${request.nextUrl.search}`, {
      method: request.method, body, headers: incoming, signal: AbortSignal.timeout(12_000),
      cache: 'no-store', redirect: 'manual',
    });
    const outgoing = new Headers(headers);
    const dest = response.headers.get('location');
    if (dest) {
      const url = new URL(dest);
      if (!(url.origin === site || (oauth && url.origin === 'https://accounts.google.com'))) return unavailable(502);
      outgoing.set('location', url.toString());
    }
    for (const key of ['content-type', 'retry-after', 'x-sb-error-code', 'x-supabase-api-version']) {
      const value = response.headers.get(key);
      if (value) outgoing.set(key, value);
    }
    if (response.status >= 500) return unavailable(503);
    return new NextResponse(response.body, { status: response.status, headers: outgoing });
  } catch {
    return unavailable(503);
  }
}
