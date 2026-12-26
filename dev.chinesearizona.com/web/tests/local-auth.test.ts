import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as storeSession } from '@/app/api/auth/session/route';
import { readEmailLink } from '@/lib/email-link';
import { handleLocalAuth, probeLocalAuth } from '@/lib/local-auth';
import { resolveLocalizedText } from '@/lib/article-localization';

const origin = 'https://chinesearizona.com';
const network = vi.fn();
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ getSupabaseClient: () => ({ auth: { getUser } }) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
  vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', origin);
  vi.stubEnv('LOCAL_AUTH_PORT', '3210');
  vi.stubEnv('AUTH_EMAIL_DELIVERY', '');
  vi.stubEnv('AUTH_GOOGLE_LOGIN', '');
  vi.stubGlobal('fetch', network);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function json(path: string, body: unknown, from = origin) {
  return new NextRequest(origin + path, { method: 'POST', headers: {
    origin: from, 'content-type': 'application/json', cookie: 'private=cookie',
    'x-forwarded-for': '192.0.2.1', authorization: 'Bearer local-session',
  }, body: JSON.stringify(body) });
}

describe('same-origin local accounts', () => {
  it('never exposes administration, storage, foreign targets or disabled capabilities', async () => {
    for (const target of ['admin', 'rest', 'storage', 'rpc', 'authorize']) {
      expect((await handleLocalAuth(json('/auth/v1/' + target, {}), target)).status).toBe(404);
    }
    for (const target of ['signup', 'recover', 'resend']) {
      expect((await handleLocalAuth(json('/auth/v1/' + target, {}), target)).status).toBe(503);
    }
    vi.stubEnv('AUTH_EMAIL_DELIVERY', 'enabled');
    expect((await handleLocalAuth(json('/?redirect_to=https://example.org/link', {}), 'signup')).status).toBe(400);
    expect((await handleLocalAuth(json('/', {}, 'https://example.org'), 'signup')).status).toBe(403);
    expect((await handleLocalAuth(json('/', { value: 'x'.repeat(33000) }), 'signup')).status).toBe(400);
    vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', 'https://another.invalid');
    expect(await probeLocalAuth()).toBe(false);
    expect((await handleLocalAuth(json('/', {}), 'signup')).status).toBe(404);
    expect(network).not.toHaveBeenCalled();
  });

  it('only sends the account request to loopback without application cookies or proxy headers', async () => {
    network.mockResolvedValueOnce(Response.json({ name: 'GoTrue' })).mockResolvedValueOnce(Response.json({ ok: true }));
    expect(await probeLocalAuth()).toBe(true);
    const result = await handleLocalAuth(json('/auth/v1/token?grant_type=refresh_token', { key: 'value' }), 'token');
    const [url, init] = network.mock.calls[1];
    expect(url).toBe('http://127.0.0.1:3210/token?grant_type=refresh_token');
    expect(init.headers.get('cookie')).toBeNull();
    expect(init.headers.get('x-forwarded-for')).toBeNull();
    expect(init.headers.get('authorization')).toBe('Bearer local-session');
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(result.status).toBe(200);
  });

  it('does not follow an untrusted account redirect or return service internals', async () => {
    network.mockResolvedValueOnce(Response.redirect('https://unrelated.invalid/link', 303))
      .mockResolvedValueOnce(new Response('internal diagnostic', { status: 500 }));
    const verify = () => handleLocalAuth(new NextRequest(origin + '/auth/v1/verify'), 'verify');
    expect((await verify()).status).toBe(502);
    const unavailable = await verify();
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).not.toContain('internal diagnostic');
  });

  it('checks the token with the provider before writing HTTP-only cookies', async () => {
    const tokens = { accessToken: 'one', refreshToken: 'two' };
    expect((await storeSession(json('/', tokens, 'https://example.org'))).status).toBe(403);
    expect((await storeSession(json('/', { ...tokens, expiresIn: -1 }))).status).toBe(400);
    expect((await storeSession(json('/', { ...tokens, extra: 'x'.repeat(18000) }))).status).toBe(400);
    expect(getUser).not.toHaveBeenCalled();
    getUser.mockResolvedValueOnce({ error: true, data: {} }).mockResolvedValueOnce({ data: { user: { id: 'test' } } });
    const failed = await storeSession(json('/', tokens));
    expect(failed.status).toBe(401);
    expect(failed.headers.has('set-cookie')).toBe(false);
    const valid = await storeSession(json('/', tokens));
    expect(valid.status).toBe(200);
    expect(valid.headers.get('set-cookie')).toContain('HttpOnly');
  });

  it.each(['local', 'snapshot'])('leaves uncached copy local in %s mode', async (mode) => {
    vi.stubEnv('DIRECTORY_SOURCE', mode);
    await resolveLocalizedText({ en: 'Rehearsal only AZ 107787' }, 'zh');
    expect(network).not.toHaveBeenCalled();
  });
});

describe('one-time email confirmation', () => {
  const token = 'unit-test-code-'.repeat(4);
  const data = (type: string, to: string) => '#' + new URLSearchParams({ type, to, token_hash: token });
  it('preserves the correct language and destination without sending the code onward', () => {
    expect(readEmailLink(data('signup', origin + '/zh/auth/join?complete=1&next=%2Fzh%2Fdashboard'), origin))
      .toEqual({ type: 'signup', locale: 'zh', token, destination: '/zh/dashboard' });
    expect(readEmailLink(data('recovery', origin + '/auth/reset-password?next=%2Fdashboard'), origin))
      .toEqual({ type: 'recovery', locale: 'en', token, destination: '/auth/reset-password?next=%2Fdashboard&type=recovery' });
  });
  it('rejects ambiguous and off-site links and keeps the return path on this site', () => {
    expect(readEmailLink(data('signup', 'https://unrelated.invalid'), origin)).toBeNull();
    expect(readEmailLink(data('invite', '/'), origin)).toBeNull();
    expect(readEmailLink(data('signup', '/') + '&type=recovery', origin)).toBeNull();
    expect(readEmailLink('#type=signup', origin)).toBeNull();
    expect(readEmailLink(data('signup', '/auth/join?next=%2F%2Funrelated.invalid'), origin)?.destination).toBe('/');
    expect(readEmailLink(data('recovery', '/somewhere'), origin)?.destination).toBe('/auth/reset-password?type=recovery');
  });
});
