import type { User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Instant claim approval (#537): only a Google sign-in whose Google-verified
// email exactly matches the listing's email on record, on a live listing with
// no owner and no approved claim. Everything else stays in manual review.

function token(methods: string[]) {
  const payload = Buffer.from(JSON.stringify({ sub: 'u-1', amr: methods.map((method) => ({ method, timestamp: 1 })) })).toString(
    'base64url'
  );
  return `header.${payload}.signature`;
}

const googleToken = token(['oauth']);
const passwordToken = token(['password']);

function user(identities: Array<{ provider: string; identity_data?: Record<string, unknown> }>, email = 'owner@apexdental.com'): User {
  return { id: 'u-1', email, identities } as unknown as User;
}

const googleUser = user([
  { provider: 'google', identity_data: { email: 'ApexDentalCare@Gmail.com', email_verified: true } },
]);

type Listing = { id: string; email: string | null; phone?: string; owner_profile_id: string | null; status: string | null } | null;

function fakeClient(options: { listing?: Listing; matches?: unknown[] | null; approvedClaims?: unknown[]; claimsError?: boolean } = {}) {
  const listing =
    options.listing === undefined
      ? { id: 'b-1', email: '  apexdentalcare@gmail.com ', owner_profile_id: null, status: 'live' }
      : options.listing;
  const tables: string[] = [];
  function from(table: string) {
    tables.push(table);
    const builder: Record<string, unknown> = {};
    for (const op of ['select', 'eq', 'limit', 'ilike']) {
      builder[op] = () => builder;
    }
    builder.maybeSingle = () => Promise.resolve({ data: listing, error: null });
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve(
        table === 'businesses'
          ? { data: options.matches === undefined ? [listing] : options.matches, error: null }
          : options.claimsError ? { data: null, error: { message: 'boom' } } : { data: options.approvedClaims ?? [], error: null }
      ).then(resolve);
    return builder;
  }
  return { client: { from }, tables };
}

const approveBusinessClaim = vi.fn();
const recordClaimReviewNote = vi.fn();

async function load(client = fakeClient()) {
  // A fresh module per load, so one test can try several setups.
  vi.resetModules();
  vi.doMock('@/lib/supabase', () => ({ getSupabaseServiceClient: () => client.client }));
  vi.doMock('@/lib/directory-moderation', () => ({ approveBusinessClaim, recordClaimReviewNote }));
  return import('@/lib/claim-auto-approval');
}

const claim = { id: 'c-1', businessSlug: 'apex-dental-care-chandler' };

beforeEach(() => {
  vi.resetModules();
  approveBusinessClaim.mockReset();
  approveBusinessClaim.mockResolvedValue({ businessSlug: 'apex-dental-care-chandler', createdListing: false });
  recordClaimReviewNote.mockReset();
  recordClaimReviewNote.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.doUnmock('@/lib/supabase');
  vi.doUnmock('@/lib/directory-moderation');
});

describe('instant claim approval: yes', () => {
  it('approves through the admin approval path when the Google-verified email matches, ignoring case and spaces', async () => {
    const { autoApproveClaimIfEligible, AUTO_APPROVAL_REVIEW_NOTE } = await load();

    await expect(autoApproveClaimIfEligible({ user: googleUser, accessToken: googleToken, claim })).resolves.toBe(
      'apex-dental-care-chandler'
    );
    expect(approveBusinessClaim).toHaveBeenCalledWith({ claimId: 'c-1', actorRole: 'auto' });
    expect(recordClaimReviewNote).toHaveBeenCalledWith('c-1', AUTO_APPROVAL_REVIEW_NOTE);
    expect(AUTO_APPROVAL_REVIEW_NOTE).toBe('auto: Google-verified email matches the listing email');
  });
});

describe('instant claim approval: no, stays in manual review', () => {
  async function decide(input: { user?: User; accessToken?: string | null; client?: ReturnType<typeof fakeClient>; claim?: typeof claim }) {
    const { decideClaimAutoApproval } = await load(input.client);
    return decideClaimAutoApproval({
      user: input.user ?? googleUser,
      accessToken: input.accessToken === undefined ? googleToken : input.accessToken,
      claim: input.claim ?? claim,
    });
  }

  it('a password account with the same email', async () => {
    const passwordUser = user([{ provider: 'email', identity_data: { email: 'apexdentalcare@gmail.com', email_verified: true } }]);
    expect(await decide({ user: passwordUser, accessToken: passwordToken })).toEqual({
      approve: false,
      reason: 'no_google_verified_email',
    });
  });

  it('a password session even when the account also has Google linked', async () => {
    expect(await decide({ accessToken: passwordToken })).toEqual({ approve: false, reason: 'no_google_verified_email' });
  });

  it('a Google account with a different email, including a same-domain address', async () => {
    const other = user([{ provider: 'google', identity_data: { email: 'frontdesk@gmail.com', email_verified: true } }]);
    expect(await decide({ user: other })).toEqual({ approve: false, reason: 'email_does_not_match' });

    const sameDomain = user([{ provider: 'google', identity_data: { email: 'agent@remax.com', email_verified: true } }]);
    const listing = { id: 'b-1', email: 'office@remax.com', owner_profile_id: null, status: 'live' };
    expect(await decide({ user: sameDomain, client: fakeClient({ listing }) })).toEqual({
      approve: false,
      reason: 'email_does_not_match',
    });
  });

  it('a Google email that Google has not verified, or no verified flag at all', async () => {
    const unverified = user([{ provider: 'google', identity_data: { email: 'apexdentalcare@gmail.com', email_verified: false } }]);
    expect(await decide({ user: unverified })).toEqual({ approve: false, reason: 'no_google_verified_email' });

    const missingFlag = user([{ provider: 'google', identity_data: { email: 'apexdentalcare@gmail.com' } }]);
    expect(await decide({ user: missingFlag })).toEqual({ approve: false, reason: 'no_google_verified_email' });

    const stringFlag = user([{ provider: 'google', identity_data: { email: 'apexdentalcare@gmail.com', email_verified: 'true' } }]);
    expect(await decide({ user: stringFlag })).toEqual({ approve: false, reason: 'no_google_verified_email' });
  });

  it('missing identity or session data', async () => {
    expect(await decide({ user: user([]) })).toEqual({ approve: false, reason: 'no_google_verified_email' });
    expect(await decide({ accessToken: null })).toEqual({ approve: false, reason: 'no_google_verified_email' });
    expect(await decide({ accessToken: 'not-a-jwt' })).toEqual({ approve: false, reason: 'no_google_verified_email' });
    expect(await decide({ accessToken: 'a.%%%.c' })).toEqual({ approve: false, reason: 'no_google_verified_email' });
  });

  it('requires a unique identity even across sites already hidden from the directory', async () => {
    for (const matches of [[{ id: 'b-1' }, { id: 'b-2' }], [], [{ id: 'b-2' }], null]) {
      expect(await decide({ client: fakeClient({ matches }) })).toEqual({
        approve: false, reason: 'email_not_unique',
      });
    }
  });

  it('leaves known vendor domains and ordering support numbers for manual review', async () => {
    for (const [email, phone] of [
      ['vendor@menufy.com', undefined],
      ['owner@support.doordash.com', undefined],
      ['owner@apexdental.com', '+1 (913) 738-9399'],
    ]) {
      const listing = { id: 'b-1', email: email!, phone, owner_profile_id: null, status: 'live' };
      const google = user([{ provider: 'google', identity_data: { email, email_verified: true } }]);
      expect(await decide({ user: google, client: fakeClient({ listing }) })).toEqual({
        approve: false, reason: 'vendor_contact',
      });
    }
  });

  it('a listing with no email on record', async () => {
    for (const email of [null, '', '   ']) {
      const listing = { id: 'b-1', email, owner_profile_id: null, status: 'live' };
      expect(await decide({ client: fakeClient({ listing }) })).toEqual({ approve: false, reason: 'listing_has_no_email' });
    }
  });

  it('a listing that already has an owner', async () => {
    const listing = { id: 'b-1', email: 'apexdentalcare@gmail.com', owner_profile_id: 'p-9', status: 'live' };
    expect(await decide({ client: fakeClient({ listing }) })).toEqual({ approve: false, reason: 'listing_already_owned' });
  });

  it('a second claim on a listing that already has an approved claim', async () => {
    expect(await decide({ client: fakeClient({ approvedClaims: [{ id: 'c-0' }] }) })).toEqual({
      approve: false,
      reason: 'listing_has_approved_claim',
    });
    expect(await decide({ client: fakeClient({ claimsError: true }) })).toEqual({ approve: false, reason: 'claims_unreadable' });
  });

  it('a listing that is not live, is missing, or a new-business request', async () => {
    const pending = { id: 'b-1', email: 'apexdentalcare@gmail.com', owner_profile_id: null, status: 'pending_review' };
    expect(await decide({ client: fakeClient({ listing: pending }) })).toEqual({ approve: false, reason: 'listing_not_live' });
    expect(await decide({ client: fakeClient({ listing: null }) })).toEqual({ approve: false, reason: 'listing_not_found' });
    expect(await decide({ claim: { id: 'c-2' } as typeof claim })).toEqual({ approve: false, reason: 'new_listing_request' });
  });

  it('never approves when the rule says no, and keeps the claim pending if approval fails', async () => {
    const { autoApproveClaimIfEligible } = await load(
      fakeClient({ listing: { id: 'b-1', email: 'someone@else.com', owner_profile_id: null, status: 'live' } })
    );
    await expect(autoApproveClaimIfEligible({ user: googleUser, accessToken: googleToken, claim })).resolves.toBeNull();
    expect(approveBusinessClaim).not.toHaveBeenCalled();

    vi.resetModules();
    approveBusinessClaim.mockRejectedValueOnce(new Error('This listing is already assigned to another owner profile.'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const again = await load();
    await expect(again.autoApproveClaimIfEligible({ user: googleUser, accessToken: googleToken, claim })).resolves.toBeNull();
    expect(recordClaimReviewNote).not.toHaveBeenCalled();
  });
});
