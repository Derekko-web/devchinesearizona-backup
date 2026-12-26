import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as google } from '@/app/api/auth/google/route';
import { POST as reset } from '@/app/api/auth/reset-password/route';
import { POST as signup } from '@/app/api/auth/signup/route';
import { authLoginOptions } from '@/lib/auth-login-options';
import { AuthPageView } from '@/views/auth-page';
import { ResetPasswordPageView } from '@/views/reset-password-page';

const { createClient, resend, resetPasswordForEmail } = vi.hoisted(() => ({
  createClient: vi.fn(), resend: vi.fn(), resetPasswordForEmail: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/auth/AuthProvider', () => ({
  useAuth: () => ({ isConfigured: true, isLoading: false, user: null }),
}));

const next = '/zh/add-business?businessSlug=test-shop';
function request(intent: string) {
  const body = new FormData();
  body.set('email', 'owner@shop.test');
  body.set('locale', 'zh');
  body.set('next', next);
  body.set('intent', intent);
  if (intent === 'signup') body.set('password', 'a-test-password');
  return new NextRequest('http://localhost:3000/api/auth/' + intent, { method: 'POST', body });
}

function location(response: Response) {
  const url = new URL(response.headers.get('location')!);
  expect(decodeURIComponent(url.href)).not.toContain('owner@shop.test');
  expect(decodeURIComponent(url.href)).not.toContain('a-test-password');
  expect(url.searchParams.get('next')).toBe(next);
  return url;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000');
  vi.stubEnv('NEXT_PUBLIC_AUTH_ORIGIN', 'http://localhost:3000');
  vi.stubEnv('AUTH_EMAIL_DELIVERY', '');
  vi.stubEnv('AUTH_GOOGLE_LOGIN', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:51000');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test-only');
  createClient.mockReturnValue({ auth: { resend, resetPasswordForEmail } });
});
afterEach(() => vi.unstubAllEnvs());

describe('auth capabilities and feedback', () => {
  it('keeps password login while hiding unconfigured providers and showing contact support', async () => {
    expect(authLoginOptions()).toEqual({ emailDelivery: false, googleLogin: false });
    const login = renderToStaticMarkup(<AuthPageView locale="en" page="login" />);
    const join = renderToStaticMarkup(<AuthPageView locale="en" page="join" />);
    const recovery = renderToStaticMarkup(<ResetPasswordPageView locale="zh" />);
    expect(login).toContain('/api/auth/login');
    for (const html of [login, join, recovery]) {
      expect(html).not.toContain('/api/auth/signup');
      expect(html).not.toContain('/api/auth/reset-password');
      expect(html).not.toContain('/auth/google');
      expect(html).toContain('/contact');
    }
    expect(recovery).toContain('目前暫停寄送');
    expect(location(await signup(request('signup'))).searchParams.get('tone')).toBe('error');
    expect(location(await signup(request('resend'))).searchParams.get('tone')).toBe('error');
    expect(location(await reset(request('reset-password'))).searchParams.get('tone')).toBe('error');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('redirects a disabled Google start to login and independently enables configured Google', async () => {
    const url = 'http://localhost/api/auth/google?locale=zh&next=' + encodeURIComponent(next);
    expect(location(await google(new NextRequest(url))).pathname).toBe('/zh/auth/login');
    vi.stubEnv('AUTH_GOOGLE_LOGIN', 'enabled');
    expect(location(await google(new NextRequest(url))).pathname).toBe('/zh/auth/google');
    const join = renderToStaticMarkup(<AuthPageView locale="zh" page="join" />);
    expect(join).toContain('使用 Google 繼續');
    expect(join).not.toContain('/api/auth/signup');
  });

  it('supports confirmation resends without exposing contact information or account existence', async () => {
    vi.stubEnv('AUTH_EMAIL_DELIVERY', 'enabled');
    expect(renderToStaticMarkup(<AuthPageView locale="en" page="join" />)).toContain('Request another confirmation');
    resend.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { status: 422, message: 'unknown account' } });
    const first = location(await signup(request('resend')));
    const second = location(await signup(request('resend')));
    expect(first.href).toBe(second.href);
    expect(first.searchParams.get('message')).not.toContain('Google');
    expect(resend).toHaveBeenCalledWith({
      type: 'signup', email: 'owner@shop.test', options: { emailRedirectTo: 'http://localhost:3000/zh/auth/join?complete=1&next=' + encodeURIComponent(next) },
    });
  });

  it('reports provider failures without exposing backend messages or promising delivery', async () => {
    vi.stubEnv('AUTH_EMAIL_DELIVERY', 'enabled');
    resend.mockRejectedValueOnce(new Error('private provider error'));
    expect(location(await signup(request('resend'))).searchParams.get('tone')).toBe('error');
    resetPasswordForEmail.mockResolvedValueOnce({ error: { message: 'private provider error' } });
    const failed = location(await reset(request('reset-password')));
    expect(failed.searchParams.get('tone')).toBe('error');
    expect(failed.searchParams.get('message')).not.toContain('provider');
    resetPasswordForEmail.mockResolvedValueOnce({ error: null });
    const result = location(await reset(request('reset-password')));
    expect(result.searchParams.get('message')).toContain('垃圾郵件匣');
    expect(result.searchParams.get('message')).not.toContain('已寄出');
    expect(resetPasswordForEmail.mock.calls[1][1].redirectTo).toContain('/zh/auth/reset-password');
  });
});
