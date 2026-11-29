import { parseBilingualDetails, type BilingualDetailsInput } from '@/lib/business-bilingual';
import { parseBusinessBasics, type BusinessBasics } from '@/lib/business-basics';
import type { Business, Locale, ProfileRole } from '@/lib/types';
import { getSupabaseServiceClient } from '@/lib/supabase';
import { invalidateDirectoryCache } from '@/lib/directory-cache';

type OwnedBusinessRow = {
  id: string;
  slug: string;
  owner_profile_id?: string | null;
};

async function updateBusinessPhotosForProfileWrite(input: {
  businessSlug: string;
  profileId: string;
  role: ProfileRole;
  heroImage?: string;
  gallery: string[];
}) {
  const client = getSupabaseServiceClient();
  if (!client) {
    throw new Error('Business editing requires Supabase configuration.');
  }

  const { data, error } = await client
    .from('businesses')
    .select('id, slug, owner_profile_id')
    .eq('slug', input.businessSlug)
    .maybeSingle();

  if (error || !data) {
    throw new Error('Business not found.');
  }

  const business = data as OwnedBusinessRow;
  const canManageAnyBusiness = input.role === 'moderator' || input.role === 'admin';
  if (!canManageAnyBusiness && business.owner_profile_id !== input.profileId) {
    throw new Error('You cannot edit this business.');
  }

  const { error: updateError } = await client
    .from('businesses')
    .update({
      hero_image: input.heroImage ?? null,
      gallery: input.gallery,
      last_updated: new Date().toISOString(),
    })
    .eq('id', business.id);

  if (updateError) {
    throw new Error('Unable to update business photos.');
  }

  return {
    businessSlug: business.slug,
  };
}

// "Hide this listing" on the owner's dashboard (#582). It used to delete the
// row, which permanently removed a listing we researched and built. Now it
// only takes the listing off the public site ("suppressed" is never public)
// and keeps everything, so we can show it again on request.
async function hideBusinessForProfileWrite(input: {
  businessSlug: string;
  profileId: string;
  role: ProfileRole;
}) {
  const client = getSupabaseServiceClient();
  if (!client) {
    throw new Error('Business editing requires Supabase configuration.');
  }

  const { data, error } = await client
    .from('businesses')
    .select('id, slug, owner_profile_id')
    .eq('slug', input.businessSlug)
    .maybeSingle();

  if (error || !data) {
    throw new Error('Business not found.');
  }

  const business = data as OwnedBusinessRow;
  const canManageAnyBusiness = input.role === 'moderator' || input.role === 'admin';
  if (!canManageAnyBusiness && business.owner_profile_id !== input.profileId) {
    throw new Error('You cannot hide this business.');
  }

  const { error: hideError } = await client
    .from('businesses')
    .update({ status: 'suppressed', last_updated: new Date().toISOString() })
    .eq('id', business.id);
  if (hideError) {
    throw new Error('Unable to hide this business.');
  }

  return {
    businessSlug: business.slug,
  };
}

// Saves the bilingual details for a listing (issue #411). Owners edit their
// own listings; moderators and admins can edit any listing.
async function updateBusinessBilingualDetailsForProfileWrite(input: {
  businessSlug: string;
  profileId: string;
  role: ProfileRole;
  details: BilingualDetailsInput;
  locale: Locale;
}) {
  const client = getSupabaseServiceClient();
  if (!client) {
    throw new Error('Business editing requires Supabase configuration.');
  }

  const { data, error } = await client
    .from('businesses')
    .select('id, slug, owner_profile_id, languages')
    .eq('slug', input.businessSlug)
    .maybeSingle();

  if (error || !data) {
    throw new Error(input.locale === 'zh' ? '找不到這個商家。' : 'Business not found.');
  }

  const business = data as OwnedBusinessRow & { languages?: string[] | null };
  const canManageAnyBusiness = input.role === 'moderator' || input.role === 'admin';
  if (!canManageAnyBusiness && business.owner_profile_id !== input.profileId) {
    throw new Error(input.locale === 'zh' ? '你無法編輯這個商家。' : 'You cannot edit this business.');
  }

  const details = parseBilingualDetails(input.details, input.locale, business.languages ?? []);
  const { error: updateError } = await client
    .from('businesses')
    .update({
      languages: details.languages,
      wechat_id: details.wechatId ?? null,
      accepts_wechat_pay: details.acceptsWeChatPay,
      accepts_alipay: details.acceptsAlipay,
      chinese_menu_or_forms: details.chineseMenuOrForms,
      // Only when the owner changed it, so saving works before the column exists (#533).
      ...(details.profession !== undefined ? { profession: details.profession } : {}),
      last_updated: new Date().toISOString(),
    })
    .eq('id', business.id);

  if (updateError) {
    throw new Error(
      input.locale === 'zh' ? '目前無法儲存雙語資訊。' : 'Unable to save bilingual details right now.'
    );
  }

  return { businessSlug: business.slug, details };
}

type BusinessBasicsRow = {
  id: string;
  phone: string | null;
  website: string | null;
  address: string | null;
  hours_json: Business['hours'] | null;
  short_description_en: string | null;
  short_description_zh_tw: string | null;
  description_en: string | null;
  description_zh_tw: string | null;
};

// The stored values, not the display ones: the listing loader fills an empty
// Chinese description with the English one, which must not be saved back as
// Chinese (#576). Keyed by business id; missing on any read error.
export async function getStoredBusinessBasics(businessIds: string[]): Promise<Map<string, BusinessBasics>> {
  const result = new Map<string, BusinessBasics>();
  const client = getSupabaseServiceClient();
  if (!client || businessIds.length === 0) {
    return result;
  }

  const { data, error } = await client
    .from('businesses')
    .select('id, phone, website, address, hours_json, short_description_en, short_description_zh_tw, description_en, description_zh_tw')
    .in('id', businessIds);
  if (error || !Array.isArray(data)) {
    return result;
  }

  for (const row of data as BusinessBasicsRow[]) {
    result.set(row.id, {
      phone: row.phone,
      website: row.website,
      address: row.address,
      hours: Array.isArray(row.hours_json)
        ? row.hours_json.filter((item) => item && typeof item.label === 'string' && typeof item.value === 'string')
        : [],
      shortDescription: { en: row.short_description_en ?? '', zh: row.short_description_zh_tw ?? '' },
      description: { en: row.description_en ?? '', zh: row.description_zh_tw ?? '' },
    });
  }
  return result;
}

// The columns owners edit (#576), as stored, for the change log.
const BASICS_COLUMNS = [
  'phone',
  'website',
  'address',
  'hours_json',
  'short_description_en',
  'short_description_zh_tw',
  'description_en',
  'description_zh_tw',
] as const;
type BasicsColumn = (typeof BASICS_COLUMNS)[number];

export type BusinessEditChanges = Partial<Record<BasicsColumn, { from: unknown; to: unknown }>>;

export function diffBusinessBasics(
  before: Partial<Record<BasicsColumn, unknown>>,
  after: Record<BasicsColumn, unknown>
): BusinessEditChanges {
  const changes: BusinessEditChanges = {};
  for (const column of BASICS_COLUMNS) {
    const from = before[column] ?? null;
    const to = after[column] ?? null;
    if (JSON.stringify(from) !== JSON.stringify(to)) {
      changes[column] = { from, to };
    }
  }
  return changes;
}

// Phone, website, address, opening hours and descriptions, changed by the
// approved owner (or an admin) from the dashboard (#576). Live right away;
// every save that changes something is recorded in business_edit_log.
async function updateBusinessBasicsForProfileWrite(input: {
  businessSlug: string;
  profileId: string;
  role: ProfileRole;
  basics: Record<string, unknown>;
  locale: Locale;
}) {
  const client = getSupabaseServiceClient();
  if (!client) {
    throw new Error('Business editing requires Supabase configuration.');
  }

  const { data, error } = await client
    .from('businesses')
    .select(`id, slug, owner_profile_id, ${BASICS_COLUMNS.join(', ')}`)
    .eq('slug', input.businessSlug)
    .maybeSingle();

  if (error || !data) {
    throw new Error(input.locale === 'zh' ? '找不到這個商家。' : 'Business not found.');
  }

  const business = data as unknown as OwnedBusinessRow & Partial<Record<BasicsColumn, unknown>>;
  const canManageAnyBusiness = input.role === 'moderator' || input.role === 'admin';
  if (!canManageAnyBusiness && business.owner_profile_id !== input.profileId) {
    throw new Error(input.locale === 'zh' ? '你無法編輯這個商家。' : 'You cannot edit this business.');
  }

  const basics = parseBusinessBasics(input.basics, input.locale);
  const next: Record<BasicsColumn, unknown> = {
    phone: basics.phone,
    website: basics.website,
    address: basics.address,
    hours_json: basics.hours,
    short_description_en: basics.shortDescription.en || null,
    short_description_zh_tw: basics.shortDescription.zh || null,
    description_en: basics.description.en || null,
    description_zh_tw: basics.description.zh || null,
  };
  const changes = diffBusinessBasics(business, next);
  // A new address makes the saved map point wrong, so directions fall back to
  // the address text until someone sets the point again.
  const clearMapPoint = 'address' in changes;

  const { error: updateError } = await client
    .from('businesses')
    .update({
      ...next,
      ...(clearMapPoint ? { lat: null, lng: null } : {}),
      last_updated: new Date().toISOString(),
    })
    .eq('id', business.id);

  if (updateError) {
    throw new Error(input.locale === 'zh' ? '目前無法儲存商家資料。' : 'Unable to save your listing details right now.');
  }

  if (Object.keys(changes).length > 0) {
    // Best effort: a missing log table must never block an owner's save.
    try {
      const { error: logError } = await client.from('business_edit_log').insert({
        business_id: business.id,
        business_slug: business.slug,
        profile_id: input.profileId,
        actor_role: input.role,
        changes,
      });
      if (logError) {
        console.error('[business-edit-log] Could not record the edit:', logError.message);
      }
    } catch (logError) {
      console.error('[business-edit-log] Could not record the edit:', logError);
    }
  }

  return { businessSlug: business.slug, basics, changedFields: Object.keys(changes) };
}

// Writes that change what a listing shows clear the shared directory cache (#524),
// so the owner and visitors see the change on the next page load.
export async function updateBusinessPhotosForProfile(...args: Parameters<typeof updateBusinessPhotosForProfileWrite>) {
  try {
    return await updateBusinessPhotosForProfileWrite(...args);
  } finally {
    invalidateDirectoryCache();
  }
}

export async function hideBusinessForProfile(...args: Parameters<typeof hideBusinessForProfileWrite>) {
  try {
    return await hideBusinessForProfileWrite(...args);
  } finally {
    invalidateDirectoryCache();
  }
}

export async function updateBusinessBilingualDetailsForProfile(...args: Parameters<typeof updateBusinessBilingualDetailsForProfileWrite>) {
  try {
    return await updateBusinessBilingualDetailsForProfileWrite(...args);
  } finally {
    invalidateDirectoryCache();
  }
}

export async function updateBusinessBasicsForProfile(...args: Parameters<typeof updateBusinessBasicsForProfileWrite>) {
  try {
    return await updateBusinessBasicsForProfileWrite(...args);
  } finally {
    invalidateDirectoryCache();
  }
}
