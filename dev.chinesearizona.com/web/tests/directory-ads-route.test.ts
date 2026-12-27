import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

describe('directory ad checkout route', () => {
  it('passes the current request origin into checkout creation', async () => {
    const requireApiUser = vi.fn().mockResolvedValue({
      profile: { id: 'profile-1' },
      response: null,
      user: { email: 'owner@example.com' },
    });
    const withApiAuthSession = vi.fn((response: Response) => response);
    const createDirectoryAdCheckoutForProfile = vi.fn().mockResolvedValue({
      message: 'Sponsored placement checkout created.',
      mode: 'redirect',
      url: 'https://checkout.stripe.test/session_123',
    });

    vi.doMock('@/lib/api-auth', () => ({
      requireApiUser,
      withApiAuthSession,
    }));
    vi.doMock('@/lib/directory-ads', () => ({
      createDirectoryAdCheckoutForProfile,
    }));
    vi.doMock('@/lib/rate-limit', () => ({
      checkRateLimit: vi.fn(() => true),
    }));

    const { POST } = await import('@/app/api/directory/ads/checkout/route');
    const request = new NextRequest('https://preview.chinesearizona.com/api/directory/ads/checkout', {
      body: JSON.stringify({
        budgetCents: 10_000,
        businessSlug: 'lotus-market',
      }),
      headers: {
        'content-type': 'application/json',
        'x-locale': 'en',
      },
      method: 'POST',
    });

    const response = await POST(request);

    expect(createDirectoryAdCheckoutForProfile).toHaveBeenCalledWith({
      baseUrl: 'https://preview.chinesearizona.com',
      budgetCents: 10_000,
      businessSlug: 'lotus-market',
      locale: 'en',
      profileId: 'profile-1',
      userEmail: 'owner@example.com',
    });
    await expect(response.json()).resolves.toEqual({
      message: 'Sponsored placement checkout created.',
      mode: 'redirect',
      url: 'https://checkout.stripe.test/session_123',
    });
  });

  it.each(['en', 'zh'])('keeps duplicate sponsorship attempts private in %s', async (locale) => {
    const { DirectoryCheckoutInProgress } = await import('@/lib/directory-checkout');
    vi.doMock('@/lib/api-auth', () => ({
      requireApiUser: async () => ({ profile: { id: 'profile-1' }, user: {} }),
      withApiAuthSession: (response: Response) => response,
    }));
    vi.doMock('@/lib/directory-ads', () => ({
      createDirectoryAdCheckoutForProfile: vi.fn().mockRejectedValue(new DirectoryCheckoutInProgress('private')),
    }));
    vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
    const { POST } = await import('@/app/api/directory/ads/checkout/route');
    const response = await POST(new NextRequest('https://directory.example/api/directory/ads/checkout', {
      method: 'POST', headers: { 'x-locale': locale },
      body: JSON.stringify({ budgetCents: 10000, businessSlug: 'lotus-market' }),
    }));
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.message).toContain(locale === 'zh' ? '請勿重複付款' : 'Please do not pay again');
    expect(body.message).not.toContain('private');
    expect(body.url).toBeUndefined();
  });

  it('builds checkout return links from the public host behind the proxy', async () => {
    const createDirectoryAdCheckoutForProfile = vi.fn().mockResolvedValue({
      message: 'Sponsored placement checkout created.',
      mode: 'redirect',
      url: 'https://checkout.stripe.test/session_123',
    });

    vi.doMock('@/lib/api-auth', () => ({
      requireApiUser: vi.fn().mockResolvedValue({
        profile: { id: 'profile-1' },
        response: null,
        user: { email: 'owner@example.com' },
      }),
      withApiAuthSession: vi.fn((response: Response) => response),
    }));
    vi.doMock('@/lib/directory-ads', () => ({
      createDirectoryAdCheckoutForProfile,
    }));
    vi.doMock('@/lib/rate-limit', () => ({
      checkRateLimit: vi.fn(() => true),
    }));

    const { POST } = await import('@/app/api/directory/ads/checkout/route');
    // Next builds the request URL from its bind address when it runs behind
    // the host router, so the public host only arrives in forwarded headers.
    const request = new NextRequest('http://127.0.0.1:3001/api/directory/ads/checkout', {
      body: JSON.stringify({
        budgetCents: 10_000,
        businessSlug: 'lotus-market',
      }),
      headers: {
        'content-type': 'application/json',
        'x-forwarded-host': 'chinesearizona.com',
        'x-forwarded-proto': 'https',
        'x-locale': 'en',
      },
      method: 'POST',
    });

    await POST(request);

    expect(createDirectoryAdCheckoutForProfile).toHaveBeenCalledWith(
      expect.objectContaining({ baseUrl: 'https://chinesearizona.com' })
    );
  });
});
