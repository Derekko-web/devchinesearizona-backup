import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The claim form's answer tells a claim from a new business, and says how
// long review usually takes (#469).

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

async function loadRoute(claim: { businessSlug?: string; businessName: string }, approvedSlug: string | null = null) {
  const autoApproveClaimIfEligible = vi.fn().mockResolvedValue(approvedSlug);
  const notifyAdminOfBusinessClaim = vi.fn().mockResolvedValue('email_not_configured');
  vi.doMock('@/lib/claim-auto-approval', () => ({ autoApproveClaimIfEligible }));
  vi.doMock('@/lib/api-auth', () => ({
    requireApiUser: vi.fn().mockResolvedValue({ user: { id: 'u-1', email: 'owner@example.com' }, profile: { id: 'p-1' } }),
    withApiAuthSession: (response: Response) => response,
  }));
  vi.doMock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }));
  vi.doMock('@/lib/directory-metrics.server', () => ({ recordDirectoryMetric: vi.fn() }));
  vi.doMock('@/lib/claim-notifications', () => ({ notifyAdminOfBusinessClaim }));
  vi.doMock('@/lib/directory-moderation', () => ({
    submitBusinessClaim: vi.fn().mockResolvedValue({ id: 'c-1', claimantName: 'Grace', email: 'owner@example.com', gallery: [], status: 'pending', createdAt: '', ...claim }),
  }));
  const POST = (await import('@/app/api/business-claims/route')).POST;
  return Object.assign(POST, { autoApproveClaimIfEligible, notifyAdminOfBusinessClaim });
}

function claimRequest(body: Record<string, unknown>, locale: 'en' | 'zh') {
  return new NextRequest('http://127.0.0.1:3001/api/business-claims', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-locale': locale },
    body: JSON.stringify({ businessName: 'Lotus Kitchen', claimantName: 'Grace', email: 'owner@example.com', ...body }),
  });
}

describe('POST /api/business-claims answer', () => {
  it('calls a claim a claim and a request without a listing a new business', async () => {
    const claimPost = await loadRoute({ businessSlug: 'lotus-kitchen', businessName: 'Lotus Kitchen' });
    const claim = await (await claimPost(claimRequest({ businessSlug: 'lotus-kitchen' }, 'en'))).json();
    expect(claim.message).toContain('Claim request received.');
    expect(claim.message).toContain('usually within one business day');

    vi.resetModules();
    const newPost = await loadRoute({ businessName: 'Lotus Kitchen' });
    const added = await (await newPost(claimRequest({}, 'zh'))).json();
    expect(added.message).toContain('已收到你的新增商家申請');
    expect(added.message).not.toContain('認領申請');
  });
});

describe('POST /api/business-claims instant approval (#537)', () => {
  it('tells the owner it is approved and sends them to the dashboard', async () => {
    const post = await loadRoute({ businessSlug: 'lotus-kitchen', businessName: 'Lotus Kitchen' }, 'lotus-kitchen');
    const body = await (await post(claimRequest({ businessSlug: 'lotus-kitchen' }, 'zh'))).json();

    expect(body.autoApproved).toBe(true);
    expect(body.dashboardHref).toBe('/zh/dashboard?business=lotus-kitchen&claim=approved');
    expect(body.message).toContain('已核准');
    expect(post.notifyAdminOfBusinessClaim).toHaveBeenCalledWith(expect.anything(), { autoApproved: true });

    vi.resetModules();
    const english = await loadRoute({ businessSlug: 'lotus-kitchen', businessName: 'Lotus Kitchen' }, 'lotus-kitchen');
    const en = await (await english(claimRequest({ businessSlug: 'lotus-kitchen' }, 'en'))).json();
    expect(en.message).toBe(
      'Approved: you signed in with the email address published for this business. The listing is now in your dashboard, ready for your updates.'
    );
    expect(en.dashboardHref).toBe('/dashboard?business=lotus-kitchen&claim=approved');
  });

  it('keeps the manual-review answer when the rule says no', async () => {
    const post = await loadRoute({ businessSlug: 'lotus-kitchen', businessName: 'Lotus Kitchen' }, null);
    const body = await (await post(claimRequest({ businessSlug: 'lotus-kitchen' }, 'en'))).json();

    expect(body.autoApproved).toBeUndefined();
    expect(body.message).toContain('usually within one business day');
    expect(post.notifyAdminOfBusinessClaim).toHaveBeenCalledWith(expect.anything(), { autoApproved: false });
  });
});

describe('claim write failures', () => {
  it('never implies success, leaks backend text or notifies staff for an unsaved claim', async () => {
    const post = await loadRoute({ businessName: 'Lotus Kitchen' });
    const moderation = await import('@/lib/directory-moderation');
    vi.mocked(moderation.submitBusinessClaim).mockRejectedValueOnce(new Error('private@example.invalid'));
    const response = await post(claimRequest({}, 'en'));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private@example.invalid');
    expect(post.autoApproveClaimIfEligible).not.toHaveBeenCalled();
    expect(post.notifyAdminOfBusinessClaim).not.toHaveBeenCalled();
  });

  it('rejects malformed and read-only requests before writing', async () => {
    const post = await loadRoute({ businessName: 'Lotus Kitchen' });
    const moderation = await import('@/lib/directory-moderation');
    expect((await post(claimRequest({ email: 123 }, 'zh'))).status).toBe(400);
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    try {
      expect((await post(claimRequest({}, 'en'))).status).toBe(503);
      expect(moderation.submitBusinessClaim).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
