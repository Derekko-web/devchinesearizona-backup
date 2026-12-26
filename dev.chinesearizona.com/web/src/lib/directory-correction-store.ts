import 'server-only';

import { parseBilingualDetails } from '@/lib/business-bilingual';
import { getBusinessDirectoryOverride } from '@/lib/business-directory-overrides';
import type { Correction, CorrectionQueue } from '@/lib/correction-fields';
import { rowToBusiness, type DirectoryBusinessRow } from '@/lib/directory';
import { invalidateDirectoryCache } from '@/lib/directory-cache';
import type { CorrectionReview, parseCorrection } from '@/lib/directory-corrections';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { isPublicDirectoryBusiness } from '@/lib/directory-visibility';
import { getDataServiceClient } from '@/lib/directory-database';

// Storage boundary for review. No fixtures, in-memory fallback, browser client
// or notification delivery are part of a successful submission.
function reviewClient() {
  const client = isReadOnlyDirectory() ? null : getDataServiceClient();
  if (!client) throw new Error('Review storage is unavailable.');
  return client;
}

export async function storeCorrection(input: NonNullable<ReturnType<typeof parseCorrection>>): Promise<boolean> {
  const client = reviewClient();
  const { data, error } = await client.from('businesses')
    .select('id, slug, name_en, city, address, service_area_text, phone, email, website, menu_url, hours_json, languages, status, verification_state, owner_profile:profiles!businesses_owner_profile_id_fkey(slug)')
    .eq('slug', input.slug)
    .maybeSingle();
  if (error) throw new Error('Could not load the listing for review.');
  const row = data as DirectoryBusinessRow | null;
  if (!row || row.status !== 'live' || !isPublicDirectoryBusiness(rowToBusiness(row))) {
    return false;
  }

  const result = await client.from('business_corrections').insert({
    business_id: row.id,
    business_slug: row.slug,
    field: input.field,
    observed_value: row[input.field] ?? null,
    reader_note: input.note,
    reported_source: input.source,
  }).select('id').single();
  if (result.error || !result.data?.id) throw new Error('Unable to save the correction.');
  return true;
}

const columns = 'id, business_slug, field, observed_value, reader_note, reported_source, created_at, status, reviewed_at, review_source, published_value, next_review_at';

export async function getCorrectionQueue(): Promise<CorrectionQueue> {
  const client = reviewClient();
  const [pending, history, due] = await Promise.all([
    client.from('business_corrections').select(columns, { count: 'exact' })
      .eq('status', 'pending').order('priority').order('created_at').limit(30),
    client.from('business_corrections').select(columns)
      .neq('status', 'pending').order('reviewed_at', { ascending: false }).limit(20),
    client.from('business_corrections').select(columns)
      .lte('next_review_at', new Date().toISOString()).order('next_review_at').limit(20),
  ]);
  if (pending.error || history.error || due.error || !pending.data || !history.data || !due.data) {
    throw new Error('Review queue unavailable.');
  }
  return {
    count: pending.count ?? pending.data.length,
    pending: pending.data as Correction[],
    history: history.data as Correction[],
    due: due.data as Correction[],
  };
}

export async function commitCorrectionReview(review: CorrectionReview, reviewerId: string) {
  const client = reviewClient();
  let value = review.value;
  if (review.decision !== 'dismissed') {
    const { data, error } = await client.from('business_corrections')
      .select('business_slug, field, observed_value, status, published_value').eq('id', review.id).maybeSingle();
    if (error) throw new Error('Could not load correction.');
    if (!data || review.field !== data.field) return 'conflict';
    const override = getBusinessDirectoryOverride(data.business_slug);
    if (override?.status === 'suppressed' || (review.field === 'website' && override?.website !== undefined)) {
      return 'override';
    }
    if (review.field === 'languages' && review.decision === 'applied') {
      const original = data.status === 'pending' ? data.observed_value : data.published_value;
      value = parseBilingualDetails({ languages: value }, 'en', original ?? []).languages;
    }
  }
  const { data, error } = await client.rpc('review_business_correction', {
    p_id: review.id,
    p_actor_id: reviewerId,
    p_field: review.field,
    p_decision: review.decision,
    p_source: review.source,
    p_value: value,
  });
  if (!error && data === 'conflict') return 'conflict';
  if (error || data !== review.decision) throw new Error('Could not confirm the review.');
  if (review.decision === 'applied') invalidateDirectoryCache();
  return 'saved';
}
