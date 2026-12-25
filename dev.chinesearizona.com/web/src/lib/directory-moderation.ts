import { parseBusinessPhotoSet } from '@/lib/business-media';
import { getDirectoryCategories } from '@/lib/directory';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { getSupabaseServiceClient } from '@/lib/supabase';
import type { BusinessClaim, BusinessCategory, ModerationReport, ProfileRole } from '@/lib/types';
import { invalidateDirectoryCache } from '@/lib/directory-cache';

type ClaimInput = {
  businessSlug?: string;
  businessName: string;
  claimantName: string;
  email: string;
  profileId: string;
  category?: string;
  city?: string;
  details?: string;
  heroImage?: string;
  gallery?: string[];
};

type ReportInput = {
  entitySlug: string;
  entityType?: ModerationReport['entityType'];
  reason: string;
};

type BusinessClaimRow = {
  id: string;
  business_id?: string | null;
  profile_id?: string | null;
  business_slug?: string | null;
  business_name: string;
  claimant_name: string;
  email: string;
  category_slug?: string | null;
  city?: string | null;
  details?: string | null;
  hero_image?: string | null;
  gallery?: string[] | null;
  status: BusinessClaim['status'];
  created_at: string;
};

type ClaimantProfileRow = {
  id: string;
  role: ProfileRole;
  auth_user_id?: string | null;
};

type BusinessOwnerRow = {
  id: string;
  slug: string;
  owner_profile_id?: string | null;
  status?: string | null;
  verification_state?: 'unverified' | 'claimed' | 'editor_verified' | null;
  hero_image?: string | null;
  gallery?: string[] | null;
};

type ClaimApprovalInput = {
  claimId: string;
  // 'auto' is the instant-approval rule (#537). Only server code can pass it:
  // the admin route passes the signed-in profile's role, which is never 'auto'.
  actorRole: ProfileRole | 'auto';
  categorySlug?: string;
  city?: string;
  heroImage?: string;
  gallery?: string[];
};

type ClaimApprovalResult = {
  businessSlug: string;
  createdListing: boolean;
};

function textOrUndefined(value?: string | null): string | undefined {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalize(value?: string | null): string {
  return value?.trim().toLowerCase() ?? '';
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function nextProfileRole(role: ProfileRole): ProfileRole {
  return role === 'member' ? 'business_owner' : role;
}

function resolveApprovedBusinessStatus(status?: string | null): 'live' | 'stale' | 'suppressed' {
  if (status === 'stale' || status === 'suppressed') {
    return status;
  }

  return 'live';
}

function buildClaimedListingDescription(
  businessName: string,
  city: string,
  categorySlug: string
): string {
  const normalizedCategory = categorySlug.trim().toLowerCase();
  const categoryLabel = {
    dining: 'restaurant',
    education: 'education service',
    medical: 'medical practice',
    'legal-finance': 'legal or financial service',
    moving: 'relocation service',
    'local-services': 'local service',
    'home-services': 'home service',
    shopping: 'shop',
    travel: 'travel service',
  }[normalizedCategory] ?? 'local business';

  return `${businessName} is a ${categoryLabel} in ${city}, Arizona.`;
}

function resolveCategorySlug(
  categories: BusinessCategory[],
  requestedSlug?: string,
  claimCategory?: string
): string | undefined {
  const normalizedRequested = normalize(requestedSlug);
  if (normalizedRequested) {
    const directMatch = categories.find((category) => normalize(category.slug) === normalizedRequested);
    if (directMatch) {
      return directMatch.slug;
    }
  }

  const normalizedClaimCategory = normalize(claimCategory);
  if (!normalizedClaimCategory) {
    return undefined;
  }

  const matchedCategory = categories.find((category) => {
    const aliases = [
      category.slug,
      slugify(category.slug),
      category.name.en,
      category.name.zh,
      slugify(category.name.en),
      slugify(category.name.zh ?? ''),
    ];

    return aliases.some((alias) => normalize(alias) === normalizedClaimCategory);
  });

  return matchedCategory?.slug;
}

async function buildUniqueBusinessSlug(
  client: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  preferredSlug?: string,
  businessName?: string
) {
  const baseSlug = slugify(preferredSlug || businessName || '') || 'business';

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = attempt === 0 ? baseSlug : `${baseSlug}-${attempt + 2}`;
    const { data, error } = await client
      .from('businesses')
      .select('id')
      .eq('slug', candidate)
      .maybeSingle();

    if (error) {
      throw new Error('Could not check listing availability.');
    }
    if (!data) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
}

// Only the profile recorded from the authenticated session can own a listing.
// An email typed into a form is a private contact, never proof of ownership.
async function ensureClaimantProfile(
  client: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  claim: BusinessClaimRow
): Promise<ClaimantProfileRow | null> {
  if (!claim.profile_id) return null;
  const { data, error } = await client
    .from('profiles')
    .select('id, role, auth_user_id')
    .eq('id', claim.profile_id)
    .maybeSingle();
  return error || !data?.auth_user_id ? null : data;
}

async function getClaimBusiness(
  client: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  claim: BusinessClaimRow
): Promise<BusinessOwnerRow | null> {
  const businessSlug = textOrUndefined(claim.business_slug);
  if (!claim.business_id && !businessSlug) return null;
  if (!claim.business_id) throw new Error('Claim has no linked listing. Ask the owner to resubmit.');
  const { data, error } = await client
    .from('businesses')
    .select('id, slug, owner_profile_id, status, verification_state, hero_image, gallery')
    .eq('id', claim.business_id)
    .maybeSingle();

  if (error || !data || (businessSlug && data.slug !== businessSlug)) {
    throw new Error('Could not confirm the listing linked to this claim.');
  }
  if (!['live', 'pending_review'].includes(data.status)) {
    throw new Error('Resolve the listing status before approving this claim.');
  }
  return data;
}

async function resolveCategoryId(
  client: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  categorySlug: string
): Promise<string> {
  const { data, error } = await client
    .from('business_categories')
    .select('id')
    .eq('slug', categorySlug)
    .maybeSingle();

  if (error || !data?.id) {
    throw new Error('Unable to find the selected directory category.');
  }

  return data.id;
}

export async function submitBusinessClaim(input: ClaimInput): Promise<BusinessClaim> {
  const businessSlug = textOrUndefined(input.businessSlug);
  const businessName = input.businessName.trim();
  const claimantName = input.claimantName.trim();
  const email = input.email.trim().toLowerCase();
  const category = textOrUndefined(input.category);
  const city = textOrUndefined(input.city);
  const details = textOrUndefined(input.details);
  const heroImage = textOrUndefined(input.heroImage);
  const gallery = input.gallery ?? [];
  const serviceClient = getSupabaseServiceClient();
  if (serviceClient && !isReadOnlyDirectory() && input.profileId) {
    let businessId: string | undefined;
    if (businessSlug) {
      const { data, error } = await serviceClient
        .from('businesses')
        .select('id, status, owner_profile_id')
        .eq('slug', businessSlug)
        .maybeSingle();

      if (error || !data?.id || data.status !== 'live' || data.owner_profile_id) {
        throw new Error('Listing unavailable for claims.');
      }
      businessId = data.id;
    }

    const { data, error } = await serviceClient
      .from('business_claims')
      .insert({
        business_id: businessId ?? null,
        profile_id: input.profileId,
        business_slug: businessSlug ?? null,
        business_name: businessName,
        claimant_name: claimantName,
        email,
        category_slug: category ?? null,
        city: city ?? null,
        details: details ?? null,
        hero_image: heroImage ?? null,
        gallery,
      })
      .select(
        'id, business_id, business_slug, business_name, claimant_name, email, category_slug, city, details, hero_image, gallery, status, created_at'
      )
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id,
        businessId: data.business_id ?? undefined,
        businessSlug: data.business_slug ?? undefined,
        businessName: data.business_name,
        claimantName: data.claimant_name,
        email: data.email,
        category: data.category_slug ?? undefined,
        city: data.city ?? undefined,
        details: data.details ?? undefined,
        heroImage: data.hero_image ?? undefined,
        gallery: data.gallery ?? [],
        status: data.status,
        createdAt: data.created_at,
      };
    }
  }

  throw new Error('Unable to save the business request.');
}

async function approveBusinessClaimWrite(input: ClaimApprovalInput): Promise<ClaimApprovalResult> {
  const client = getSupabaseServiceClient();
  if (!client || isReadOnlyDirectory()) {
    throw new Error('Business claim approval is temporarily unavailable.');
  }

  if (!['moderator', 'admin', 'auto'].includes(input.actorRole)) {
    throw new Error('Only moderators and admins can approve business claims.');
  }

  const { data: claim, error } = await client
    .from('business_claims')
    .select(
      'id, business_id, profile_id, business_slug, business_name, claimant_name, email, category_slug, city, details, hero_image, gallery, status, created_at'
    )
    .eq('id', input.claimId)
    .maybeSingle();

  if (error || !claim) {
    throw new Error('Unable to find that business claim.');
  }

  if (claim.status !== 'pending') {
    throw new Error('This business claim has already been reviewed.');
  }

  const claimantProfile = await ensureClaimantProfile(client, claim as BusinessClaimRow);
  if (!claimantProfile) {
    throw new Error('No signed-in profile is linked to this claim. Ask the owner to resubmit.');
  }

  const existingBusiness = await getClaimBusiness(client, claim as BusinessClaimRow);
  const categories = await getDirectoryCategories();
  const resolvedCategorySlug = resolveCategorySlug(
    categories,
    textOrUndefined(input.categorySlug),
    claim.category_slug
  );
  const resolvedCity = textOrUndefined(input.city) ?? textOrUndefined(claim.city);
  const pendingHeroImage = textOrUndefined(input.heroImage) ?? textOrUndefined(claim.hero_image);
  const pendingGallery = input.gallery ?? claim.gallery ?? [];
  const hasPendingPhotos = Boolean(pendingHeroImage) || pendingGallery.length > 0;
  const resolvedPhotos = parseBusinessPhotoSet(
    {
      heroImage: pendingHeroImage ?? existingBusiness?.hero_image,
      gallery: pendingGallery,
    },
    'en'
  );
  const now = new Date().toISOString();

  let businessId = existingBusiness?.id ?? textOrUndefined(claim.business_id);
  let businessSlug = existingBusiness?.slug ?? textOrUndefined(claim.business_slug);
  let createdListing = false;

  if (existingBusiness) {
    if (
      existingBusiness.owner_profile_id &&
      existingBusiness.owner_profile_id !== claimantProfile.id
    ) {
      throw new Error('This listing is already assigned to another owner profile.');
    }

    const nextVerificationState =
      existingBusiness.verification_state === 'editor_verified'
        ? 'editor_verified'
        : 'claimed';

    const { error: updateBusinessError } = await client
      .from('businesses')
      .update({
        owner_profile_id: claimantProfile.id,
        verified: true,
        status: resolveApprovedBusinessStatus(existingBusiness.status),
        verification_state: nextVerificationState,
        hero_image: hasPendingPhotos
          ? (resolvedPhotos.heroImage ?? existingBusiness.hero_image ?? null)
          : (existingBusiness.hero_image ?? null),
        gallery: hasPendingPhotos ? resolvedPhotos.gallery : (existingBusiness.gallery ?? []),
        last_updated: now,
      })
      .eq('id', existingBusiness.id);

    if (updateBusinessError) {
      throw new Error('Unable to connect the existing listing to the claimant profile.');
    }
  } else {
    if (!resolvedCategorySlug) {
      throw new Error('Choose a directory category before approving this new listing.');
    }

    if (!resolvedCity) {
      throw new Error('Add a city before approving this new listing.');
    }

    const categoryId = await resolveCategoryId(client, resolvedCategorySlug);
    const nextSlug = await buildUniqueBusinessSlug(
      client,
      textOrUndefined(claim.business_slug),
      claim.business_name
    );
    // Verification notes can contain private contact details and are never public copy.
    const description = buildClaimedListingDescription(claim.business_name, resolvedCity, resolvedCategorySlug);
    const shortDescription =
      description.length > 220 ? `${description.slice(0, 217)}...` : description;
    const { data: createdBusiness, error: createBusinessError } = await client
      .from('businesses')
      .insert({
        slug: nextSlug,
        category_id: categoryId,
        owner_profile_id: claimantProfile.id,
        name_en: claim.business_name,
        short_description_en: shortDescription,
        description_en: description,
        city: resolvedCity,
        region: resolvedCity,
        // The claim's contact email is private: owners use it to verify, not to publish.
        // Owners can add a public business email later from their dashboard.
        email: null,
        hero_image: resolvedPhotos.heroImage ?? null,
        gallery: resolvedPhotos.gallery,
        verified: true,
        status: 'live',
        verification_state: 'claimed',
        last_updated: now,
      })
      .select('id, slug')
      .maybeSingle();

    if (createBusinessError || !createdBusiness) {
      throw new Error('Unable to create a directory listing for this claim.');
    }

    businessId = createdBusiness.id;
    businessSlug = createdBusiness.slug;
    createdListing = true;
  }

  const upgradedRole = nextProfileRole(claimantProfile.role);
  if (upgradedRole !== claimantProfile.role) {
    await client
      .from('profiles')
      .update({ role: upgradedRole })
      .eq('id', claimantProfile.id);

    if (claimantProfile.auth_user_id) {
      await client
        .from('auth_profiles')
        .update({ role: upgradedRole })
        .eq('id', claimantProfile.auth_user_id);
    }
  }

  const { error: updateClaimError } = await client
    .from('business_claims')
    .update({
      status: 'approved',
      profile_id: claimantProfile.id,
      business_id: businessId ?? null,
      business_slug: businessSlug ?? null,
      category_slug: resolvedCategorySlug ?? textOrUndefined(claim.category_slug) ?? null,
      city: resolvedCity ?? null,
      hero_image: resolvedPhotos.heroImage ?? null,
      gallery: resolvedPhotos.gallery,
    })
    .eq('id', claim.id);

  if (updateClaimError) {
    throw new Error('Unable to mark the business claim as approved.');
  }

  if (!businessSlug) {
    throw new Error('The claim was approved, but no listing slug was resolved.');
  }

  return {
    businessSlug,
    createdListing,
  };
}

export async function submitModerationReport(input: ReportInput): Promise<ModerationReport> {
  const serviceClient = getSupabaseServiceClient();
  if (serviceClient && !(input.entityType === 'business' && isReadOnlyDirectory())) {
    const { data, error } = await serviceClient
      .from('reports')
      .insert({
        entity_type: input.entityType ?? 'community_post',
        entity_slug: input.entitySlug,
        reason: input.reason,
      })
      .select('id, entity_type, entity_slug, reason, created_at')
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id,
        entityType: data.entity_type,
        entitySlug: data.entity_slug,
        reason: data.reason,
        createdAt: data.created_at,
      };
    }
  }

  throw new Error('Unable to save the report.');
}

export async function getPendingBusinessClaimsSnapshot(): Promise<BusinessClaim[]> {
  const client = getSupabaseServiceClient();
  if (client) {
    const { data, error } = await client
      .from('business_claims')
      .select('id, business_id, business_slug, business_name, claimant_name, email, category_slug, city, details, hero_image, gallery, status, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (!error && data) {
      return data.map((claim) => ({
        id: claim.id,
        businessId: claim.business_id ?? undefined,
        businessSlug: claim.business_slug ?? undefined,
        businessName: claim.business_name,
        claimantName: claim.claimant_name,
        email: claim.email,
        category: claim.category_slug ?? undefined,
        city: claim.city ?? undefined,
        details: claim.details ?? undefined,
        heroImage: claim.hero_image ?? undefined,
        gallery: claim.gallery ?? [],
        status: claim.status,
        createdAt: claim.created_at,
      }));
    }
  }

  throw new Error('Claim queue unavailable.');
}

export type OwnerPendingClaim = {
  id: string;
  businessName: string;
  businessSlug?: string;
  createdAt: string;
};

// Claims this owner sent that staff have not reviewed yet, so the dashboard
// can say "under review" instead of showing nothing (#451).
export async function getPendingBusinessClaimsForProfile(profileId: string): Promise<OwnerPendingClaim[]> {
  const client = getSupabaseServiceClient();
  if (!client || !profileId) {
    return [];
  }

  const { data, error } = await client
    .from('business_claims')
    .select('id, business_name, business_slug, created_at')
    .eq('profile_id', profileId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as Array<{ id: string; business_name: string; business_slug: string | null; created_at: string }>).map(
    (claim) => ({
      id: claim.id,
      businessName: claim.business_name,
      businessSlug: claim.business_slug ?? undefined,
      createdAt: claim.created_at,
    })
  );
}

export async function getModerationReportsSnapshot(): Promise<ModerationReport[]> {
  const client = getSupabaseServiceClient();
  if (client) {
    const { data, error } = await client
      .from('reports')
      .select('id, entity_type, entity_slug, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      return data.map((report) => ({
        id: report.id,
        entityType: report.entity_type,
        entitySlug: report.entity_slug,
        reason: report.reason,
        createdAt: report.created_at,
      }));
    }
  }

  throw new Error('Moderation queue unavailable.');
}

// Notes why a claim was decided, e.g. the instant-approval rule (#537). Best
// effort: the claim is already approved, so a missing column (migration not
// applied yet) only loses the note.
export async function recordClaimReviewNote(claimId: string, note: string): Promise<void> {
  const client = getSupabaseServiceClient();
  if (!client) {
    return;
  }

  const { error } = await client
    .from('business_claims')
    .update({ review_note: note.slice(0, 300), reviewed_at: new Date().toISOString() })
    .eq('id', claimId);
  if (error) {
    console.error('[claims] Unable to save the review note:', error.message);
  }
}

export type AutoApprovedClaim = {
  id: string;
  businessSlug?: string;
  businessName: string;
  claimantName: string;
  email: string;
  reviewNote: string;
  reviewedAt?: string;
};

// Claims the instant-approval rule approved, newest first, for /admin.
export async function getAutoApprovedClaims(limit = 20): Promise<AutoApprovedClaim[]> {
  const client = getSupabaseServiceClient();
  if (!client) {
    return [];
  }

  const { data, error } = await client
    .from('business_claims')
    .select('id, business_slug, business_name, claimant_name, email, review_note, reviewed_at')
    .like('review_note', 'auto:%')
    .order('reviewed_at', { ascending: false })
    .limit(limit);
  if (error || !Array.isArray(data)) {
    return [];
  }

  return (
    data as Array<{
      id: string;
      business_slug: string | null;
      business_name: string;
      claimant_name: string;
      email: string;
      review_note: string;
      reviewed_at: string | null;
    }>
  ).map((row) => ({
    id: row.id,
    businessSlug: row.business_slug ?? undefined,
    businessName: row.business_name,
    claimantName: row.claimant_name,
    email: row.email,
    reviewNote: row.review_note,
    reviewedAt: row.reviewed_at ?? undefined,
  }));
}

// Writes that change what a listing shows clear the shared directory cache (#524),
// so the owner and visitors see the change on the next page load.
export async function approveBusinessClaim(...args: Parameters<typeof approveBusinessClaimWrite>) {
  try {
    return await approveBusinessClaimWrite(...args);
  } finally {
    invalidateDirectoryCache();
  }
}
