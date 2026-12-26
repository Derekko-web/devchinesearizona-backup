import { beforeEach, describe, expect, it, vi } from 'vitest';

import { approveBusinessClaim, rejectBusinessClaim } from '@/lib/directory-moderation';

const { service } = vi.hoisted(() => ({ service: vi.fn() }));

vi.mock('@/lib/supabase', () => ({ getSupabaseServiceClient: service }));
vi.mock('@/lib/directory', () => ({
  getDirectoryCategories: async () => [{ slug: 'dining', name: { en: 'Dining', zh: '餐飲' } }],
}));

const approval = {
  actorRole: 'admin' as const, actorProfileId: 'staff-1', reviewNote: 'Verified on the official business line.',
  categorySlug: 'dining', city: 'Phoenix', claimId: 'claim-1',
};

const claim = {
  id: 'claim-1', profile_id: 'profile-1', business_id: null, business_slug: null,
  business_name: "Derek's ramen", claimant_name: 'Derek', email: 'private@contact.test',
  category_slug: 'dining', city: 'Phoenix', details: 'Private verification notes, never public.',
  hero_image: 'https://example.com/storefront.jpg',
  gallery: ['https://example.com/interior.jpg', 'https://example.com/menu.jpg'],
  status: 'pending',
};

function fakeClient(rows: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {
    business_claims: claim,
    profiles: { id: 'profile-1', auth_user_id: 'user-1', role: 'member' },
    businesses: null, business_categories: { id: 'category-1' }, ...rows,
  };
  const from = vi.fn((table: string) => {
    if (!(table in data)) throw new Error('Unexpected contact lookup');
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: data[table], error: null }),
    };
    return query;
  });
  const rpc = vi.fn().mockResolvedValue({ data: 'approved', error: null });
  service.mockReturnValue({ from, rpc });
  return { from, rpc };
}

describe('directory moderation', () => {
  beforeEach(() => service.mockReset());

  it('prepares one atomic, public-safe listing approval with the original photo set', async () => {
    const { rpc } = fakeClient();
    await expect(approveBusinessClaim(approval)).resolves.toEqual({
      businessSlug: 'derek-s-ramen', createdListing: true,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('review_directory_claim', expect.objectContaining({
      p_claim_id: claim.id, p_actor_id: approval.actorProfileId, p_review_note: approval.reviewNote,
      p_listing: {
        id: null, slug: 'derek-s-ramen', owner_profile_id: 'profile-1', name_en: claim.business_name,
        category_id: 'category-1', category_slug: 'dining', city: 'Phoenix',
        hero_image: claim.hero_image, gallery: claim.gallery,
        description_en: "Derek's ramen is a restaurant in Phoenix, Arizona.",
        short_description_en: "Derek's ramen is a restaurant in Phoenix, Arizona.",
      },
    }));
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('private@contact.test');
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('Private verification notes');
  });

  it('publishes existing pending-review listings by stable id and promotes the first gallery photo', async () => {
    const existing = { id: 'business-1', slug: 'derek-s-tea', status: 'pending_review', owner_profile_id: null };
    const { rpc } = fakeClient({
      business_claims: { ...claim, business_id: existing.id, business_slug: existing.slug, hero_image: null },
      businesses: existing,
    });
    await expect(approveBusinessClaim(approval)).resolves.toEqual({
      businessSlug: existing.slug, createdListing: false,
    });
    expect(rpc.mock.calls[0][1].p_listing).toEqual({
      id: existing.id, slug: existing.slug, owner_profile_id: 'profile-1',
      hero_image: claim.gallery[0], gallery: [claim.gallery[1]],
    });
  });

  it('never assigns a typed verification address or replaces an unavailable linked listing', async () => {
    for (const rows of [
      { business_claims: { ...claim, profile_id: null } },
      { profiles: null },
      { business_claims: { ...claim, business_id: 'missing', business_slug: 'missing' } },
      { business_claims: { ...claim, business_slug: 'missing' } },
    ]) {
      const { rpc, from } = fakeClient(rows);
      await expect(approveBusinessClaim(approval)).rejects.toThrow();
      expect(from).not.toHaveBeenCalledWith('auth_profiles');
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it('requires an affirmative commit result, including for rejection', async () => {
    const { rpc } = fakeClient();
    rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(approveBusinessClaim(approval)).rejects.toThrow('confirm');
    rpc.mockResolvedValueOnce({ data: 'rejected', error: null });
    await rejectBusinessClaim({ claimId: claim.id, reviewerId: 'staff-1', reviewNote: 'Ownership disputed' });
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_listing: null, p_actor_id: 'staff-1' });
  });
});
