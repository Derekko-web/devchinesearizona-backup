import 'server-only';

import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { getDataServiceClient } from '@/lib/directory-database';

// This is the transport boundary for private review transactions. Each call
// must commit in one PostgreSQL transaction, including its audit entry.
export async function commitClaimReview(input: {
  claimId: string;
  reviewer: { profileId: string } | { authUserId: string; verifiedEmail: string };
  note: string;
  listing: Record<string, unknown> | null;
}): Promise<void> {
  const client = isReadOnlyDirectory() ? null : getDataServiceClient();
  if (!client) throw new Error('Claim review is unavailable.');
  const { data, error } = await client.rpc('review_directory_claim', {
    p_claim_id: input.claimId,
    p_actor_id: 'profileId' in input.reviewer ? input.reviewer.profileId : null,
    p_auto_user_id: 'authUserId' in input.reviewer ? input.reviewer.authUserId : null,
    p_verified_email: 'verifiedEmail' in input.reviewer ? input.reviewer.verifiedEmail : null,
    p_review_note: input.note,
    p_listing: input.listing,
  });

  if (error || data !== (input.listing ? 'approved' : 'rejected')) {
    throw new Error('Could not confirm the claim decision. Reload the queue and check the listing.');
  }
}
