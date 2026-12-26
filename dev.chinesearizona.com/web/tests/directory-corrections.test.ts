import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST as review } from '@/app/api/admin/corrections/route';
import { POST as submit } from '@/app/api/directory/corrections/route';
import { parseCorrectionReview } from '@/lib/directory-corrections';

const { service, requireUser, rateLimit, invalidate } = vi.hoisted(() => ({
  service: vi.fn(), requireUser: vi.fn(), rateLimit: vi.fn(), invalidate: vi.fn(),
}));

vi.mock('@/lib/directory-cache', () => ({ invalidateDirectoryCache: invalidate }));
vi.mock('@/lib/api-auth', () => ({
  requireApiUser: requireUser,
  withApiAuthSession: (response: Response) => response,
}));
vi.mock('@/lib/supabase', () => ({ getSupabaseServiceClient: service }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: rateLimit }));

const id = '00000000-0000-0000-0000-000000000100';
const listing = {
  id: 'b', slug: 'test-shop', name_en: 'Shop', city: 'Phoenix', address: '123 Test St',
  status: 'live', phone: '480-111-1111', email: 'public@shop.test', verification_state: 'editor_verified',
};
const report = { slug: listing.slug, field: 'phone', note: 'Please check the listed phone.' };
const change = { id, field: 'phone', decision: 'applied', value: '480-222-1234', source: 'Official website' };

function request(input: unknown, site = 'chinesearizona.com') {
  return new NextRequest('https://' + site + '/api/directory/corrections', {
    method: 'POST', body: JSON.stringify(input), headers: { 'content-type': 'application/json', 'x-locale': 'zh' },
  });
}

function fake(options: { saved?: boolean; visible?: boolean; field?: string; result?: string | null } = {}) {
  const insert = vi.fn(() => corrections);
  const businesses = {
    select: () => businesses, eq: () => businesses, maybeSingle: async () => ({
      data: options.visible === false ? { ...listing, status: 'suppressed' } : listing, error: null,
    }),
  };
  const corrections = {
    select: () => corrections, eq: () => corrections, insert,
    maybeSingle: async () => ({
      data: { business_slug: listing.slug, field: options.field ?? 'phone', observed_value: ['Spanish'], status: 'pending' },
      error: null,
    }),
    single: async () => options.saved === false
      ? { data: null, error: { message: 'private db error' } } : { data: { id }, error: null },
  };
  const rpc = vi.fn().mockResolvedValue({
    data: options.result === undefined ? 'applied' : options.result, error: null,
  });
  service.mockReturnValue({ from: (name: string) => name === 'businesses' ? businesses : corrections, rpc });
  return { insert, rpc };
}

beforeEach(() => {
  vi.clearAllMocks();
  rateLimit.mockReturnValue(true);
  requireUser.mockResolvedValue({
    user: { app_metadata: { role: 'moderator' } }, profile: { id: 'staff', role: 'moderator' },
  });
});

afterEach(() => vi.unstubAllEnvs());

describe('reader corrections', () => {
  it('stores a server-observed field and a private note, never client authority or contact fields', async () => {
    const { insert, rpc } = fake();
    const response = await submit(request({
      ...report, note: '<b>新電話</b>', source: 'https://shop.test/locations',
      status: 'applied', observed_value: 'fake', business_id: 'wrong', email: 'private@shop.test',
    }));
    expect(response.status).toBe(201);
    expect((await response.json()).message).toContain('核對');
    expect(insert).toHaveBeenCalledExactlyOnceWith({
      business_slug: listing.slug, business_id: listing.id, field: 'phone', reader_note: '新電話',
      reported_source: 'https://shop.test/locations', observed_value: listing.phone,
    });
    expect(requireUser).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects malformed, credentialed, automated and oversized submissions', async () => {
    for (const body of [
      { field: 'email' }, { field: 'owner_profile_id' }, { field: '__proto__' },
      { source: 'javascript:alert(1)' }, { source: 'https://user:pass@shop.test' },
      { fax: 'bot' }, { note: 'x' }, { note: 'x'.repeat(501) }, { extra: 'x'.repeat(13000) },
    ]) expect((await submit(request({ ...report, ...body }))).status).toBe(400);
    rateLimit.mockReturnValue(false);
    expect((await submit(request(report))).status).toBe(429);
    expect(service).not.toHaveBeenCalled();
  });

  it('does not accept hidden, foreign-city or snapshot listings', async () => {
    const { insert } = fake({ visible: false });
    expect((await submit(request(report))).status).toBe(404);
    expect((await submit(request(report, 'unconfigured.test'))).status).toBe(503);
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect((await submit(request(report))).status).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });

  it('never acknowledges a failed write or reveals backend errors', async () => {
    fake({ saved: false });
    const response = await submit(request(report));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private db error');
  });
});

describe('correction review', () => {
  it('requires both trusted app metadata and an authenticated staff profile', async () => {
    requireUser.mockResolvedValueOnce({ user: { user_metadata: { role: 'admin' } }, profile: { id: 'x', role: 'admin' } });
    expect((await review(request(change))).status).toBe(403);
    expect(service).not.toHaveBeenCalled();
  });

  it('uses the authenticated reviewer, publishes through the transaction and clears caches on success', async () => {
    const { rpc } = fake();
    expect((await review(request({ ...change, reviewer: 'forged' }))).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('review_business_correction', {
      p_id: id, p_actor_id: 'staff', p_field: 'phone', p_decision: 'applied',
      p_source: change.source, p_value: change.value,
    });
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it('preserves recorded languages outside the editor options', async () => {
    const { rpc } = fake({ field: 'languages' });
    await review(request({ ...change, field: 'languages', value: ['Cantonese'] }));
    expect(rpc.mock.calls[0][1].p_value).toEqual(['Cantonese', 'Spanish']);
  });

  it('reports stale, failed and unconfirmed decisions distinctly', async () => {
    fake({ result: 'conflict' });
    expect((await review(request(change))).status).toBe(409);
    fake({ result: null });
    expect((await review(request(change))).status).toBe(503);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('requires separate evidence and explicit closure confirmation', () => {
    for (const body of [
      { source: '' }, { field: 'email' }, { value: '555-0100' }, { value: '(913) 738-9399' },
      { field: 'hours_json', value: 'broken' }, { field: 'website', value: 'data:text/html,abc' },
      { field: 'languages', value: ['made-up'] }, { field: 'status', value: 'live' },
    ]) expect(parseCorrectionReview({ ...change, ...body }, 'en')).toBeNull();
    expect(parseCorrectionReview({ ...change, field: 'status', confirmedClosure: true }, 'en')?.value).toBe('suppressed');
    expect(parseCorrectionReview({ ...change, decision: 'dismissed' }, 'en')?.value).toBeNull();
  });
});
