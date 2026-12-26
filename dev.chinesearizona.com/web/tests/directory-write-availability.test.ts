import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/report/route';
import {
  getModerationReportsSnapshot,
  getPendingBusinessClaimsSnapshot,
  submitBusinessClaim,
  submitModerationReport,
} from '@/lib/directory-moderation';

const { service, analytics } = vi.hoisted(() => ({ service: vi.fn(), analytics: vi.fn() }));

vi.mock('@/lib/api-auth', () => ({
  requireApiUser: async () => ({ user: { id: 'user' }, profile: { id: 'p' } }),
  withApiAuthSession: (response: Response) => response,
}));
vi.mock('@/lib/directory', () => ({ getDirectoryCategories: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ getSupabaseServiceClient: service }));
vi.mock('@/lib/directory-metrics.server', () => ({ recordDirectoryMetric: analytics }));

const claim = { businessName: 'Local shop', email: 'owner@shop.test', claimantName: 'Person', profileId: 'p' };
const report = { entityType: 'business' as const, entitySlug: 'shop', reason: 'incorrect' };

describe('directory queue availability', () => {
  beforeEach(() => {
    service.mockReset();
    analytics.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('never substitutes local demo rows for inaccessible queues or writes', async () => {
    service.mockReturnValue(null);
    await expect(submitBusinessClaim(claim)).rejects.toThrow('save');
    await expect(submitModerationReport(report)).rejects.toThrow('save');
    await expect(getPendingBusinessClaimsSnapshot()).rejects.toThrow('unavailable');
    await expect(getModerationReportsSnapshot()).rejects.toThrow('unavailable');
  });

  it('does not create a new business when the claimed listing cannot be found', async () => {
    const insert = vi.fn();
    const query = {
      select: () => query, eq: () => query, insert, maybeSingle: async () => ({ data: null, error: null }),
    };
    service.mockReturnValue({ from: () => query });
    await expect(submitBusinessClaim({ ...claim, businessSlug: 'missing' })).rejects.toThrow('unavailable');
    expect(insert).not.toHaveBeenCalled();
  });

  it('never reports success or emits analytics on a failed database insert', async () => {
    const query = {
      select: () => query, insert: () => query, maybeSingle: async () => ({ data: null, error: { message: 'outage' } }),
    };
    service.mockReturnValue({ from: () => query });
    await expect(submitBusinessClaim(claim)).rejects.toThrow('save');
    const response = await POST(new NextRequest('http://localhost/api/report', {
      method: 'POST', body: JSON.stringify(report), headers: { 'x-locale': 'zh' },
    }));
    expect(response.status).toBe(503);
    expect((await response.json()).message).toContain('稍後再試');
    expect(analytics).not.toHaveBeenCalled();
  });

  it('leaves storage unchanged during snapshot mode', async () => {
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    const from = vi.fn();
    service.mockReturnValue({ from });
    await expect(submitModerationReport(report)).rejects.toThrow('save');
    await expect(submitBusinessClaim(claim)).rejects.toThrow('save');
    expect(from).not.toHaveBeenCalled();
  });
});
