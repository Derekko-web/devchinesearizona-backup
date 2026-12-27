import 'server-only';

import type { User } from '@supabase/supabase-js';

import { approveBusinessClaim } from '@/lib/directory-moderation';
import { normalizePhoneDigits } from '@/lib/phone';
import { getDataServiceClient } from '@/lib/directory-database';

// Instant claim approval (#537, CEO decision). A claim is approved the moment
// it is submitted only when ALL of these hold:
//   1. The session comes from Google sign-in and Google itself reports the
//      email as verified. Email-and-password accounts never qualify.
//   2. That verified email equals the listing's `email` on record, trimmed and
//      case-insensitive. Exact address only, never a domain match.
//   3. The listing has a non-empty email, no owner, is live, and has no other
//      approved claim. Shared addresses and ordering vendors require review.
// Anything else stays in manual review. Missing or unreadable data always
// means manual review.

export const AUTO_APPROVAL_REVIEW_NOTE = 'auto: Google-verified email matches the listing email';

export type ClaimAutoApprovalDecision =
  | { approve: true; reviewNote: string }
  | { approve: false; reason: string };

export function normalizeClaimEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

// Reads the "amr" (how the user signed in) from the session's access token.
// The payload is decoded without checking the signature, so the token MUST be
// the one Supabase validated for this user: `requireApiUser(...).accessToken`
// (the Bearer or cookie token passed to getUser, or the refreshed session's
// token). Never pass a token read from the request separately.
export function sessionSignInMethods(accessToken: string | null | undefined): string[] {
  if (!accessToken) {
    return [];
  }

  const payload = accessToken.split('.')[1];
  if (!payload) {
    return [];
  }

  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      amr?: Array<{ method?: unknown }>;
    };
    return Array.isArray(claims.amr)
      ? claims.amr.map((entry) => (typeof entry?.method === 'string' ? entry.method : '')).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

// The email Google verified for this user in this session, or null.
// - `user` comes from Supabase Auth's own `getUser(accessToken)` on the server,
//   so its `identities` are Supabase's record, not something the browser sent.
// - The Google identity's `identity_data.email_verified` is Google's own
//   verified flag, copied by Supabase from Google's ID token.
// - The session's `amr` must say it was an OAuth sign-in, so a password
//   session never qualifies even if the account also has Google linked.
export function googleVerifiedSessionEmail(user: User, accessToken: string | null | undefined): string | null {
  if (!sessionSignInMethods(accessToken).includes('oauth')) {
    return null;
  }

  const googleIdentity = (user.identities ?? []).find((identity) => identity.provider === 'google');
  const data = googleIdentity?.identity_data as { email?: unknown; email_verified?: unknown } | undefined;
  if (!data || data.email_verified !== true) {
    return null;
  }

  const email = normalizeClaimEmail(data.email);
  return email || null;
}

type ListingForAutoApproval = {
  id: string;
  email: string | null;
  phone?: string | null;
  owner_profile_id: string | null;
  status: string | null;
};

// A marketplace account or support line can serve hundreds of stores.
function isVendorContact(email: string, phone?: string | null): boolean {
  const domain = email.split('@').at(-1) ?? '';
  return /(^|\.)(menufy|doordash|grubhub|toasttab|ubereats)\.com\.?$/i.test(domain) ||
    normalizePhoneDigits(phone) === '9137389399';
}

export async function decideClaimAutoApproval(input: {
  user: User;
  accessToken: string | null | undefined;
  claim: { id: string; businessSlug?: string };
}): Promise<ClaimAutoApprovalDecision> {
  if (!input.claim.businessSlug) {
    return { approve: false, reason: 'new_listing_request' };
  }

  const verifiedEmail = googleVerifiedSessionEmail(input.user, input.accessToken);
  if (!verifiedEmail) {
    return { approve: false, reason: 'no_google_verified_email' };
  }

  const client = getDataServiceClient();
  if (!client) {
    return { approve: false, reason: 'no_database' };
  }

  const { data: listing, error } = await client
    .from('businesses')
    .select('id, email, phone, owner_profile_id, status')
    .eq('slug', input.claim.businessSlug)
    .maybeSingle();
  if (error || !listing) {
    return { approve: false, reason: 'listing_not_found' };
  }

  const row = listing as ListingForAutoApproval;
  const listingEmail = normalizeClaimEmail(row.email);
  if (!listingEmail) {
    return { approve: false, reason: 'listing_has_no_email' };
  }
  if (row.owner_profile_id) {
    return { approve: false, reason: 'listing_already_owned' };
  }
  if (row.status !== 'live') {
    return { approve: false, reason: 'listing_not_live' };
  }
  if (listingEmail !== verifiedEmail) {
    return { approve: false, reason: 'email_does_not_match' };
  }

  if (isVendorContact(listingEmail, row.phone)) {
    return { approve: false, reason: 'vendor_contact' };
  }

  // Include stale and hidden imports. A second candidate is enough to require
  // staff review. Don't interpret unusual emails as PostgREST wildcards.
  if (!/^[a-z0-9.+_-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(listingEmail)) {
    return { approve: false, reason: 'email_needs_review' };
  }
  const { data: matches, error: matchError } = await client
    .from('businesses')
    .select('id')
    .ilike('email', '%' + listingEmail.replaceAll('_', '\\_') + '%')
    .limit(2);
  if (matchError || !Array.isArray(matches) || matches.length !== 1 || matches[0]?.id !== row.id) {
    return { approve: false, reason: 'email_not_unique' };
  }

  const { data: approvedClaims, error: claimsError } = await client
    .from('business_claims')
    .select('id')
    .eq('business_id', row.id)
    .eq('status', 'approved')
    .limit(1);
  if (claimsError || !Array.isArray(approvedClaims)) {
    return { approve: false, reason: 'claims_unreadable' };
  }
  if (approvedClaims.length > 0) {
    return { approve: false, reason: 'listing_has_approved_claim' };
  }

  return { approve: true, reviewNote: AUTO_APPROVAL_REVIEW_NOTE };
}

// The claim decision and review note are committed together.
// Returns the listing slug, or null when the claim stays in manual review
// (including any error: a failed auto-approval is just a normal pending claim).
export async function autoApproveClaimIfEligible(input: {
  user: User;
  accessToken: string | null | undefined;
  claim: { id: string; businessSlug?: string };
}): Promise<string | null> {
  try {
    const decision = await decideClaimAutoApproval(input);
    if (!decision.approve) {
      return null;
    }

    const verifiedEmail = googleVerifiedSessionEmail(input.user, input.accessToken);
    if (!verifiedEmail) return null;
    const result = await approveBusinessClaim({
      claimId: input.claim.id,
      actorRole: 'auto',
      authUserId: input.user.id,
      verifiedEmail,
      reviewNote: decision.reviewNote,
    });
    return result.businessSlug;
  } catch {
    console.error('[claims] Could not confirm automatic approval. Review the saved claim.');
    return null;
  }
}
