import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProfileRole } from '@/lib/types';

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

type ProfileRow = {
  id: string;
  slug: string;
  name: string;
  name_zh_tw: string;
  role: ProfileRole;
  city: string;
  languages: string[];
  bio_en: string;
  bio_zh_tw: string;
  auth_user_id: string;
};

function createProfile(role: ProfileRole): ProfileRow {
  return {
    id: 'profile-1',
    slug: 'member-one',
    name: 'Member One',
    name_zh_tw: 'Member One',
    role,
    city: 'Phoenix',
    languages: ['English'],
    bio_en: 'Member bio.',
    bio_zh_tw: '會員簡介。',
    auth_user_id: 'user-1',
  };
}

function mockSupabaseService(
  existingProfile: ProfileRow,
  authProfileRole: ProfileRole,
  ownerId: string | null = null
) {
  const updates: Array<{ table: string; values: Record<string, unknown> }> = [];

  const serviceClient = {
    from: vi.fn((table: string) => {
      if (table === 'businesses') {
        return {
          select: () => ({
            eq: (key: string, value: string) => ({
              limit: async (limit: number) => {
                expect([key, value, limit]).toEqual(['owner_profile_id', existingProfile.id, 1]);
                if (ownerId === 'unavailable') return { error: new Error('Offline'), data: null };
                return { data: value === ownerId ? [{ id: 'listing-1' }] : [], error: null };
              },
            }),
          }),
        };
      }

      if (table === 'profiles') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({ data: existingProfile, error: null })),
            })),
          })),
          update: vi.fn((values: Record<string, unknown>) => {
            updates.push({ table, values });
            const updatedProfile = { ...existingProfile, ...values };
            const filters: Record<string, unknown> = {};
            const query = {
              eq: (column: string, value: unknown) => {
                filters[column] = value;
                return query;
              },
              select: () => ({
                maybeSingle: async () => {
                  expect(filters).toEqual({
                    id: existingProfile.id, auth_user_id: 'user-1', role: existingProfile.role,
                  });
                  return { data: updatedProfile, error: null };
                },
              }),
            };
            return query;
          }),
        };
      }

      if (table === 'auth_profiles') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: {
                  email: 'member@example.com',
                  full_name: 'Member One',
                  role: authProfileRole,
                },
                error: null,
              })),
            })),
          })),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    }),
  };

  vi.doMock('@/lib/supabase', () => ({
    getSupabaseServiceClient: vi.fn(() => serviceClient),
  }));

  return { updates };
}

describe('ensureProfileForAuthUser role handling', () => {
  it.each([
    ['business_owner', 'member'],
    ['member', 'member'],
    [undefined, 'member'],
    ['moderator', 'moderator'],
  ] as const)('creates a new profile from signed %s as %s', async (signed, expected) => {
    const insert = vi.fn((values: Record<string, unknown>) => ({
      select: () => ({ maybeSingle: async () => ({ data: values, error: null }) }),
    }));
    vi.doMock('@/lib/supabase', () => ({
      getSupabaseServiceClient: () => ({
        from: (table: string) => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: table === 'auth_profiles' ? { full_name: 'Member One', role: 'admin' } : null,
                error: null,
              }),
            }),
          }),
          insert,
        }),
      }),
    }));
    const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');
    const profile = await ensureProfileForAuthUser({
      id: 'user-1',
      app_metadata: { role: signed },
      user_metadata: { role: 'admin', owner_profile_id: 'profile-1' },
    } as never);
    expect(profile?.role).toBe(expected);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ role: expected, auth_user_id: 'user-1' }));
  });

  it('does not promote an existing profile from auth_profiles.role', async () => {
    const { updates } = mockSupabaseService(createProfile('member'), 'admin');
    const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');

    const profile = await ensureProfileForAuthUser({
      id: 'user-1',
      email: 'member@example.com',
      app_metadata: {},
      user_metadata: {},
    } as never);

    expect(profile?.role).toBe('member');
    expect(updates).toEqual([]);
  });

  it('demotes stale elevated profile roles when app_metadata.role is absent', async () => {
    const { updates } = mockSupabaseService(createProfile('admin'), 'admin');
    const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');

    const profile = await ensureProfileForAuthUser({
      id: 'user-1',
      email: 'member@example.com',
      app_metadata: {},
      user_metadata: {},
    } as never);

    expect(profile?.role).toBe('member');
    expect(updates).toEqual([
      {
        table: 'profiles',
        values: { role: 'member' },
      },
    ]);
  });

  it('preserves business owner profiles that are managed by claim approval flows', async () => {
    const { updates } = mockSupabaseService(createProfile('business_owner'), 'admin', 'profile-1');
    const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');

    const profile = await ensureProfileForAuthUser({
      id: 'user-1',
      email: 'owner@example.com',
      app_metadata: {},
      user_metadata: {},
    } as never);

    expect(profile?.role).toBe('business_owner');
    expect(updates).toEqual([]);
  });

  it('still honors app_metadata.role as the authoritative server-managed role', async () => {
    const { updates } = mockSupabaseService(createProfile('member'), 'member');
    const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');

    const profile = await ensureProfileForAuthUser({
      id: 'user-1',
      email: 'moderator@example.com',
      app_metadata: { role: 'moderator' },
      user_metadata: {},
    } as never);

    expect(profile?.role).toBe('moderator');
    expect(updates).toEqual([
      {
        table: 'profiles',
        values: { role: 'moderator' },
      },
    ]);
  });

  it.each([
    ['business_owner', 'member', 'profile-1', 'business_owner'],
    ['member', 'member', 'profile-1', 'business_owner'],
    ['admin', 'member', 'profile-1', 'business_owner'],
    ['moderator', undefined, 'profile-1', 'business_owner'],
    ['business_owner', 'editor', 'profile-1', 'editor'],
    ['member', 'member', 'someone-else', 'member'],
    ['business_owner', 'business_owner', 'someone-else', 'member'],
    ['business_owner', undefined, null, 'member'],
    ['editor', 'member', null, 'member'],
    ['member', ' admin ', null, 'member'],
  ] as const)('syncs %s with signed %s and listing owner %s to %s',
    async (existing, signed, ownerId, expected) => {
      const { updates } = mockSupabaseService(createProfile(existing), 'admin', ownerId);
      const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');
      const profile = await ensureProfileForAuthUser({
        id: 'user-1',
        app_metadata: { role: signed },
        user_metadata: { role: 'admin', owner_profile_id: 'profile-1' },
      } as never);

      expect(profile?.role).toBe(expected);
      expect(updates).toEqual(existing === expected ? [] : [
        { table: 'profiles', values: { role: expected } },
      ]);
    });

  it.each(['admin', 'business_owner'] as const)(
    'does not trust a cached %s or overwrite ownership when the lookup fails',
    async (role) => {
      const { updates } = mockSupabaseService(createProfile(role), role, 'unavailable');
      const { ensureProfileForAuthUser } = await import('@/lib/profile-auth');
      const profile = await ensureProfileForAuthUser({
        id: 'user-1', app_metadata: { role: 'member' }, user_metadata: { role: 'admin' },
      } as never);
      expect(profile?.role).toBe('member');
      expect(updates).toEqual([]);
    });
});
