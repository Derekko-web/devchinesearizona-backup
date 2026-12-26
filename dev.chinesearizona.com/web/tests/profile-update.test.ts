import { PostgrestClient } from '@supabase/postgrest-js';
import type { User } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PATCH } from '@/app/api/auth/profile/route';
import * as database from '@/lib/directory-database';
import { handleLocalAuth } from '@/lib/local-auth';
import type { AppProfileRow } from '@/lib/profile-auth';
import { buildProfileSettingsInitialData } from '@/lib/profile-settings';
import { getServerAuthFromCookies } from '@/lib/server-auth';
import { authApiOrigin } from '@/lib/supabase';
import { proxy } from '@/proxy';

const site = 'https://directory.example';
const remote = 'https://hosted.directory.example';
const account = { id: 'user-a', email: 'owner@directory.example' };
const profile = {
  id: 'profile-a', auth_user_id: account.id, role: 'member', city: 'Mesa', slug: 'old',
  name: 'Old Name', name_zh_tw: '舊姓名', bio_en: 'Old bio', bio_zh_tw: '舊簡介',
} satisfies AppProfileRow;
const change = {
  action: 'profile', username: 'mesa-editor', firstName: 'Mesa', lastName: 'Editor',
  aboutMe: 'Arizona reader', avatarUrl: 'https://images.directory.example/avatar.jpg', website: '',
};
const network = vi.fn();
const { cookieStore } = vi.hoisted(() => ({ cookieStore: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: cookieStore }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));

beforeEach(() => {
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', site);
  vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', site);
  vi.stubEnv('LOCAL_AUTH_PORT', '3210');
  vi.stubEnv('AUTH_EMAIL_DELIVERY', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', remote);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'hosted-public');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'private-service');
  if (!globalThis.WebSocket) vi.stubGlobal('WebSocket', class {});
  network.mockReset().mockImplementation(async (url: string, init: RequestInit) => {
    if (String(url).includes('/profiles?')) {
      return Response.json([init.method === 'PATCH' ? { id: profile.id } : profile]);
    }
    return Response.json(account);
  });
  vi.stubGlobal('fetch', network);
  const local = new PostgrestClient('http://localhost', { fetch: network });
  vi.spyOn(database, 'getDataServiceClient').mockReturnValue(local);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function submit(payload: unknown = change, extra: Record<string, string> = {}) {
  return PATCH(new NextRequest(site + '/api/auth/profile', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', origin: site, cookie: 'ca-access-token=local-user',
      'x-account-id': account.id, ...extra },
    body: JSON.stringify(payload),
  }));
}

function calls(method: string) {
  return network.mock.calls.filter(([, init]) => init.method === method);
}

describe('private account updates', () => {
  it('uses the validated cookie session for the exact profile and the matching Auth user', async () => {
    const result = await submit();
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(await result.json()).toEqual({ result: 'saved' });
    const [[dbUrl, db]] = calls('PATCH');
    const url = new URL(dbUrl);
    expect(url.origin).toBe('http://localhost');
    expect(url.searchParams.get('id')).toBe('eq.profile-a');
    expect(url.searchParams.get('auth_user_id')).toBe('eq.user-a');
    expect(JSON.parse(db.body)).toEqual({ name: 'Mesa Editor', slug: change.username, bio_en: change.aboutMe });
    const [[authUrl, auth]] = calls('PUT');
    expect(authUrl).toBe(site + '/auth/v1/user');
    expect(auth.headers).toEqual({ authorization: 'Bearer local-user', apikey: 'local-public', 'content-type': 'application/json' });
    expect(JSON.parse(auth.body)).toEqual({ data: {
      first_name: 'Mesa', last_name: 'Editor', full_name: 'Mesa Editor', name: 'Mesa Editor',
      username: change.username, picture: change.avatarUrl, avatar_url: change.avatarUrl, website: null,
    } });
    expect(network.mock.calls.every(([url]) => !String(url).startsWith(remote))).toBe(true);
  });

  it('updates mirrored Chinese fields but never trusts a supplied translation', async () => {
    network.mockResolvedValueOnce(Response.json(account)).mockResolvedValueOnce(Response.json([
      { ...profile, name_zh_tw: profile.name, bio_zh_tw: '' },
    ]));
    expect((await submit()).status).toBe(200);
    expect(JSON.parse(calls('PATCH')[0][1].body)).toMatchObject({ name_zh_tw: 'Mesa Editor', bio_zh_tw: change.aboutMe });
  });

  it('retains scoped, authenticated REST updates for hosted deployments without a service key', async () => {
    vi.stubEnv('DIRECTORY_SOURCE', '');
    vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', '');
    vi.mocked(database.getDataServiceClient).mockReturnValue(null);
    expect((await submit()).status).toBe(200);
    const [[url, patch]] = calls('PATCH');
    expect(String(url)).toMatch(/^https:\/\/hosted\.directory\.example\/rest\/v1\/profiles\?/);
    expect(new Headers(patch.headers).get('authorization')).toBe('Bearer local-user');
    expect(new Headers(patch.headers).get('apikey')).toBe('hosted-public');
    expect(calls('PUT')[0][0]).toBe(remote + '/auth/v1/user');
  });

  it('does not fall back to hosted data when the private socket is unavailable', async () => {
    vi.mocked(database.getDataServiceClient).mockReturnValue(null);
    expect((await submit()).status).toBe(503);
    expect(network).toHaveBeenCalledTimes(1);
    expect(String(network.mock.calls[0][0])).toBe(site + '/auth/v1/user');
  });

  it('blocks snapshot, unknown storage modes and a mismatched local origin before any network request', async () => {
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(authApiOrigin()).toBeUndefined();
    expect((await submit()).status).toBe(503);
    vi.stubEnv('DIRECTORY_SOURCE', 'unknown');
    expect((await submit()).status).toBe(503);
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', remote);
    expect(authApiOrigin()).toBeUndefined();
    expect((await submit()).status).toBe(503);
    expect(network).not.toHaveBeenCalled();
  });

  it('refuses cross-origin requests, bearer substitutions, missing sessions and stale tabs before writing', async () => {
    expect((await submit(change, { origin: remote })).status).toBe(403);
    expect((await submit(change, { authorization: 'Bearer other' })).status).toBe(403);
    expect((await submit(change, { cookie: '' })).status).toBe(401);
    expect(network).not.toHaveBeenCalled();
    network.mockResolvedValueOnce(Response.json({ msg: 'invalid token' }, { status: 401 }));
    expect((await submit()).status).toBe(401);
    expect((await submit(change, { 'x-account-id': 'other' })).status).toBe(403);
    expect(database.getDataServiceClient).not.toHaveBeenCalled();
    expect(calls('PUT')).toHaveLength(0);
  });

  it('returns a rotated cookie only after verifying a refresh and uses the fresh access token', async () => {
    network.mockResolvedValueOnce(Response.json({
      access_token: 'fresh', refresh_token: 'rotated', expires_in: 3600, token_type: 'bearer', user: account,
    }));
    const result = await submit(change, { cookie: 'ca-refresh-token=old' });
    expect(result.status).toBe(200);
    expect(result.headers.get('set-cookie')).toContain('ca-access-token=fresh');
    expect(result.headers.get('set-cookie')).toContain('HttpOnly');
    expect(calls('PUT')[0][1].headers.authorization).toBe('Bearer fresh');
    expect(await result.text()).not.toContain('fresh');
  });

  it('rejects excess fields, unsafe URLs, control characters and oversized bodies before accessing data', async () => {
    for (const extra of [
      { role: 'admin' }, { auth_user_id: 'other' }, { userId: 'other' }, { name_zh_tw: '自行改名' },
      { username: 'a b' }, { aboutMe: '<b>test</b>' }, { firstName: 'one\ntwo' }, { lastName: false },
      { avatarUrl: 'javascript:alert(1)' }, { website: 'https://private@directory.example/a' },
      { aboutMe: 'x'.repeat(15000) }, { email: account.email },
    ]) {
      expect((await submit({ ...change, ...extra })).status).toBe(400);
    }
    expect((await submit(change, { 'content-type': 'text/plain' })).status).toBe(400);
    expect(network).not.toHaveBeenCalled();
  });

  it('does not sync account metadata after a row mismatch, missing update or slug conflict', async () => {
    network.mockResolvedValueOnce(Response.json(account))
      .mockResolvedValueOnce(Response.json([{ ...profile, auth_user_id: 'other' }]));
    expect((await submit()).status).toBe(503);
    expect(calls('PATCH')).toHaveLength(0);
    network.mockResolvedValueOnce(Response.json(account)).mockResolvedValueOnce(Response.json([profile]))
      .mockResolvedValueOnce(Response.json([]));
    expect((await submit()).status).toBe(503);
    network.mockResolvedValueOnce(Response.json(account)).mockResolvedValueOnce(Response.json([profile]))
      .mockResolvedValueOnce(Response.json({ code: '23505', message: 'private table' }, { status: 409 }));
    const duplicate = await submit();
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toEqual({ result: 'taken' });
    expect(calls('PUT')).toHaveLength(0);
  });

  it('reports a database-only save and displays those fields on reload even with stale metadata', async () => {
    network.mockResolvedValueOnce(Response.json(account)).mockResolvedValueOnce(Response.json([profile]))
      .mockResolvedValueOnce(Response.json([{ id: profile.id }])).mockRejectedValueOnce(new Error('private provider failure'));
    const result = await submit();
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ result: 'partial' });
    const user = { ...account, user_metadata: { first_name: 'Metadata', username: 'stale' } } as unknown as User;
    expect(buildProfileSettingsInitialData(user, profile)).toMatchObject({
      firstName: 'Old', lastName: 'Name', username: 'old', emailDelivery: false,
    });
  });

  it('does not start email changes when delivery is paused, including direct local account updates', async () => {
    const payload = { email: 'test@directory.example' };
    expect((await submit({ action: 'email', ...payload })).status).toBe(503);
    const request = new NextRequest(site + '/auth/v1/user', {
      method: 'PUT', headers: { origin: site }, body: JSON.stringify(payload),
    });
    expect((await handleLocalAuth(request, 'user')).status).toBe(503);
    expect(network).not.toHaveBeenCalled();
  });

  it('sends a single user-scoped change for passwords and enabled email changes without touching profiles', async () => {
    expect((await submit({ action: 'password', password: 'short' })).status).toBe(400);
    expect((await submit({ action: 'password', password: 'test-value', role: 'admin' })).status).toBe(400);
    expect((await submit({ action: 'password', password: 'test-value' })).status).toBe(200);
    vi.stubEnv('AUTH_EMAIL_DELIVERY', 'enabled');
    expect((await submit({ action: 'email', email: 'updated@directory.example' })).status).toBe(200);
    expect(calls('PUT').map(([, init]) => JSON.parse(init.body))).toEqual([
      { password: 'test-value' }, { email: 'updated@directory.example' },
    ]);
    expect(database.getDataServiceClient).not.toHaveBeenCalled();
  });
});

describe('account pages with expired access cookies', () => {
  function page(path: string, cookie = 'ca-refresh-token=old') {
    return new NextRequest(site + path, { headers: { host: 'chinesearizona.com', cookie } });
  }
  it.each(['/zh/dashboard/profile', '/admin/inbox', '/dashboard?business=test'])(
    'rotates a cookie-only session before rendering %s', async (path) => {
      network.mockResolvedValueOnce(Response.json({
        access_token: 'fresh', refresh_token: 'rotated', expires_in: 3600, token_type: 'bearer', user: account,
      }));
      const request = page(path);
      const response = await proxy(request);
      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
      expect(request.url).toBe(site + path);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(response.cookies.get('ca-access-token')).toMatchObject({ value: 'fresh', httpOnly: true });
      expect(response.cookies.get('ca-refresh-token')).toMatchObject({ value: 'rotated', httpOnly: true });
      expect(response.headers.get('x-middleware-request-cookie')).toContain('ca-access-token=fresh');
      expect(network).toHaveBeenCalledTimes(1);
      expect(calls('POST')[0][0]).toBe(site + '/auth/v1/token?grant_type=refresh_token');
    }
  );

  it('avoids provider calls on public paths, nonexpired sessions and paused account pages', async () => {
    await proxy(page('/community'));
    await proxy(page('/admin', 'ca-access-token=current; ca-refresh-token=old'));
    await proxy(page('/dashboard/profile', ''));
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect((await proxy(page('/zh/dashboard/profile'))).status).toBe(503);
    expect(network).not.toHaveBeenCalled();
  });

  it('never sends an unverified session or writes cookies from a Server Component', async () => {
    network.mockResolvedValueOnce(Response.json({ msg: 'expired' }, { status: 401 }));
    const response = await proxy(page('/admin'));
    expect(response.cookies.get('ca-access-token')).toBeUndefined();
    const set = vi.fn(() => { throw new Error('server-rendered cookies cannot be changed'); });
    cookieStore.mockResolvedValue({ get: () => ({ value: 'stale' }), set });
    network.mockResolvedValueOnce(Response.json({ msg: 'expired' }, { status: 401 }));
    expect((await getServerAuthFromCookies()).user).toBeNull();
    expect(set).not.toHaveBeenCalled();
    expect(calls('POST')).toHaveLength(1);
  });
});
