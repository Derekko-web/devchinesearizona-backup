import type { User } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The sign-in method for instant claim approval (#537) is read only from the
// access token Supabase validated for the user, never from a token re-read
// from the request.

function token(name: string, methods: string[]) {
  const payload = Buffer.from(JSON.stringify({ sub: name, amr: methods.map((method) => ({ method, timestamp: 1 })) })).toString(
    'base64url'
  );
  return `${name}.${payload}.signature`;
}

const googleUser = {
  id: 'u-1',
  email: 'apexdentalcare@gmail.com',
  identities: [{ provider: 'google', identity_data: { email: 'apexdentalcare@gmail.com', email_verified: true } }],
} as unknown as User;

const passwordBearer = token('password-bearer', ['password']);
const googleBearer = token('google-bearer', ['oauth']);
const forgedCookie = token('forged-cookie', ['oauth']);
const expiredCookie = token('expired-cookie', ['oauth']);
const refreshedGoogle = token('refreshed-google', ['oauth']);
const refreshedPassword = token('refreshed-password', ['password']);

// Supabase accepts only the tokens listed here; anything else is rejected.
function fakeSupabase(valid: Set<string>, refreshTo?: string) {
  const getUser = vi.fn(async (accessToken: string) =>
    valid.has(accessToken) ? { data: { user: googleUser }, error: null } : { data: { user: null }, error: { message: 'invalid JWT' } }
  );
  const refreshSession = vi.fn(async () =>
    refreshTo
      ? { data: { session: { access_token: refreshTo, refresh_token: 'r2', expires_in: 3600, user: googleUser }, user: googleUser }, error: null }
      : { data: { session: null, user: null }, error: { message: 'invalid refresh token' } }
  );
  const listing = { id: 'b-1', email: 'apexdentalcare@gmail.com', owner_profile_id: null, status: 'live' };
  const db = {
    from() {
      const builder: Record<string, unknown> = {};
      for (const op of ['select', 'eq', 'limit']) {
        builder[op] = () => builder;
      }
      builder.maybeSingle = () => Promise.resolve({ data: listing, error: null });
      builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
      return builder;
    },
  };
  return { getUser, refreshSession, db };
}

async function setup(fake: ReturnType<typeof fakeSupabase>) {
  vi.resetModules();
  vi.doMock('@/lib/supabase', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/supabase')>()),
    isSupabaseConfigured: () => true,
    getSupabaseClient: () => ({ auth: { getUser: fake.getUser, refreshSession: fake.refreshSession } }),
    getSupabaseServiceClient: () => fake.db,
  }));
  vi.doMock('@/lib/profile-auth', () => ({ ensureProfileForAuthUser: vi.fn().mockResolvedValue({ id: 'p-1', role: 'member' }) }));
  vi.doMock('@/lib/directory-moderation', () => ({ approveBusinessClaim: vi.fn(), recordClaimReviewNote: vi.fn() }));
  const [{ requireApiUser }, { decideClaimAutoApproval }] = await Promise.all([
    import('@/lib/api-auth'),
    import('@/lib/claim-auto-approval'),
  ]);

  return async (headers: Record<string, string>) => {
    const request = new NextRequest('http://127.0.0.1:3001/api/business-claims', { method: 'POST', headers });
    const auth = await requireApiUser(request, 'en');
    if (auth.response) {
      return { status: auth.response.status, accessToken: null, decision: null };
    }
    const decision = await decideClaimAutoApproval({
      user: auth.user,
      accessToken: auth.accessToken,
      claim: { id: 'c-1', businessSlug: 'apex-dental-care-chandler' },
    });
    return { status: 200, accessToken: auth.accessToken, decision };
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.doUnmock('@/lib/supabase');
  vi.doUnmock('@/lib/profile-auth');
  vi.doUnmock('@/lib/directory-moderation');
});

describe('instant approval reads the sign-in method only from the validated token', () => {
  it('(a) a valid Bearer token for a password session plus a forged cookie claiming oauth stays manual', async () => {
    const fake = fakeSupabase(new Set([passwordBearer]));
    const run = await setup(fake);

    const result = await run({ authorization: `Bearer ${passwordBearer}`, cookie: `ca-access-token=${forgedCookie}` });

    expect(result.accessToken).toBe(passwordBearer);
    expect(result.decision).toEqual({ approve: false, reason: 'no_google_verified_email' });
    expect(fake.getUser).not.toHaveBeenCalledWith(forgedCookie);
  });

  it('(b) a valid Bearer token for a Google session with no cookie at all approves', async () => {
    const fake = fakeSupabase(new Set([googleBearer]));
    const run = await setup(fake);

    const result = await run({ authorization: `Bearer ${googleBearer}` });

    expect(result.accessToken).toBe(googleBearer);
    expect(result.decision).toMatchObject({ approve: true });
  });

  it('(c) after a refresh, the method comes from the refreshed token, not the expired cookie', async () => {
    const google = fakeSupabase(new Set(), refreshedGoogle);
    const runGoogle = await setup(google);
    const approved = await runGoogle({ cookie: `ca-access-token=${expiredCookie}; ca-refresh-token=r1` });
    expect(approved.accessToken).toBe(refreshedGoogle);
    expect(approved.decision).toMatchObject({ approve: true });

    // The expired cookie claims oauth, but the refreshed session is a password one.
    const password = fakeSupabase(new Set(), refreshedPassword);
    const runPassword = await setup(password);
    const manual = await runPassword({ cookie: `ca-access-token=${expiredCookie}; ca-refresh-token=r1` });
    expect(manual.accessToken).toBe(refreshedPassword);
    expect(manual.decision).toEqual({ approve: false, reason: 'no_google_verified_email' });
  });

  it('a forged token alone is not a session at all', async () => {
    const run = await setup(fakeSupabase(new Set()));
    expect((await run({ authorization: `Bearer ${forgedCookie}`, cookie: `ca-access-token=${forgedCookie}` })).status).toBe(401);
  });
});
