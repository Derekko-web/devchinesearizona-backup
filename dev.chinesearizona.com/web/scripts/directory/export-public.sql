-- Run with psql -X -qAt -v ON_ERROR_STOP=1 under a read-only operator connection.
-- Write stdout to an owner-only temporary file OUTSIDE the website and Git.
-- Never export account IDs, claims, billing state, owner emails or notes.
-- Read the proof and the public fields at one point in time. A partial
-- policy-filtered view of claims or owners cannot establish public status.
begin isolation level repeatable read read only;
set local row_security = off;
do $$
begin
  if exists (
    select from public.businesses b
    left join public.profiles p on p.id=b.owner_profile_id
    left join auth.users u on u.id=p.auth_user_id
    where (b.verification_state='claimed' and b.owner_profile_id is null)
      or (b.owner_profile_id is not null and (
        b.verification_state not in ('editor_verified','claimed')
        or u.id is null or u.email_confirmed_at is null or u.deleted_at is not null or u.banned_until > now()
        or not exists (
          select from public.business_claims c where c.status='approved'
            and c.business_id=b.id and c.profile_id=b.owner_profile_id
        )
      ))
  ) or exists (
    select from public.business_claims c
    left join public.businesses b on b.id=c.business_id
    where c.status='approved' and (
      b.id is null or c.profile_id is null or c.profile_id is distinct from b.owner_profile_id
      or (c.business_slug is not null and c.business_slug is distinct from b.slug)
    )
  ) then
    raise exception 'Reconcile approved claims and confirmed, active owners before exporting.';
  end if;
end $$;

with visible as (
  select b.slug, b.name_en, b.name_zh_tw, b.short_description_en, b.short_description_zh_tw,
    b.description_en, b.description_zh_tw, b.city, b.region, b.address, b.service_area_text,
    b.phone, b.website, b.menu_url, b.services_json, b.languages, b.profession, b.search_aliases,
    b.price_range, b.hours_json, b.lat, b.lng, b.last_updated, b.status,
    case when b.owner_profile_id is not null and b.verification_state='editor_verified'
         then 'claimed' else b.verification_state end as verification_state,
    b.accepts_wechat_pay, b.accepts_alipay, b.chinese_menu_or_forms, b.newcomer_friendly,
    c.slug as category_slug
  from public.businesses b
  join public.business_categories c on c.id = b.category_id
  where b.status = 'live'
    and b.slug not in (
      '81-hong-kong-cafe-tucson', 'asian-garden-express-glendale',
      'bao-chow-tempe', 'bido-cafe',
      'chang-s-chinese-buffet-glendale', 'chili-rush-mesa',
      'china-magic-noodle-house-chandler', 'china-village-phoenix',
      'diamond-chinese-restaurant-phoenix', 'fu-jing-funding-llc-mesa',
      'kwan-s-sampan-restaurant-mesa', 'nan-zhou-hand-drawn-noodle-house-mesa',
      'ramen-hood-chandler', 'szechuan-chinese-glendale',
      'tipsy-chicken-mesa', 'yu-tian-xia-hot-pot-mesa'
    )
)
select jsonb_build_object(
  'version', 1,
  'generatedAt', current_timestamp,
  'listings', jsonb_agg(to_jsonb(visible) order by slug)
) from visible;
commit;
