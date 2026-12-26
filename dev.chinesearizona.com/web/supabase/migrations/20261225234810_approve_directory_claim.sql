-- One staff decision, including the profile upgrade and approval note, must
-- commit or roll back as a unit. No guest/client execution, including on a
-- deployment with permissive default routine privileges.
create function public.review_directory_claim(
  p_claim_id uuid, p_actor_id uuid, p_auto_user_id uuid,
  p_verified_email text, p_review_note text, p_listing jsonb
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  c public.business_claims%rowtype;
  b public.businesses%rowtype;
  owner_auth uuid;
  actor_role text;
  automatic boolean := p_auto_user_id is not null;
  photos text[];
  old_owner uuid;
begin
  if (p_actor_id is not null) = automatic or
     coalesce(char_length(btrim(p_review_note)), 0) not between 3 and 240 then
    raise exception 'Missing review evidence';
  end if;
  if automatic then
    actor_role := 'auto';
  else
    select role into actor_role from public.profiles
      where id = p_actor_id and role in ('admin', 'moderator') and auth_user_id is not null
      for share;
    if not found then raise exception 'Staff required'; end if;
  end if;

  select * into c from public.business_claims where id = p_claim_id and status = 'pending' for update;
  if not found then raise exception 'Claim is unavailable'; end if;

  if p_listing is null then
    if automatic then raise exception 'Staff required'; end if;
    update public.business_claims set status = 'rejected', reviewed_at = now(),
      review_note = p_actor_id::text || ' - ' || btrim(p_review_note)
      where id = c.id;
    return 'rejected';
  end if;

  -- Never look up an account using the address typed on the claim.
  select auth_user_id into owner_auth from public.profiles where id = c.profile_id for update;
  if owner_auth is null or c.profile_id is distinct from (p_listing->>'owner_profile_id')::uuid
    or c.profile_id = p_actor_id or (automatic and p_auto_user_id <> owner_auth) then
    raise exception 'Independent review and an authenticated claimant are required';
  end if;
  photos := array(select jsonb_array_elements_text(p_listing->'gallery'));

  if c.business_id is null then
    if automatic or c.business_slug is not null or p_listing->>'id' is not null
      or nullif(btrim(p_listing->>'city'), '') is null
      or c.business_name is distinct from p_listing->>'name_en' then
      raise exception 'New businesses require staff review';
    end if;
    insert into public.businesses (
      slug, category_id, owner_profile_id, name_en, short_description_en, description_en,
      city, region, email, hero_image, gallery, verified, status, verification_state, last_updated
    ) values (
      p_listing->>'slug', (p_listing->>'category_id')::uuid, c.profile_id,
      c.business_name, p_listing->>'short_description_en', p_listing->>'description_en',
      p_listing->>'city', p_listing->>'city', null, p_listing->>'hero_image',
      photos, true, 'live', 'claimed', now()
    ) returning * into b;
  else
    select * into b from public.businesses where id = c.business_id for update;
    if not found or b.id is distinct from (p_listing->>'id')::uuid or
       b.slug is distinct from p_listing->>'slug' or
       (c.business_slug is not null and c.business_slug <> b.slug) or
       b.status not in ('live', 'pending_review') or
       (b.owner_profile_id is not null and b.owner_profile_id <> c.profile_id) then
      raise exception 'Listing ownership or availability changed';
    end if;
    if automatic and (
      b.status <> 'live' or b.owner_profile_id is not null or
      nullif(lower(btrim(b.email)), '') is distinct from lower(btrim(p_verified_email)) or
      nullif(btrim(p_verified_email), '') is null or
      split_part(lower(btrim(b.email)), '@', 2) ~ '(^|\.)(menufy|doordash|grubhub|toasttab|ubereats)\.com\.?$' or
      regexp_replace(coalesce(b.phone, ''), '[^0-9]', '', 'g') ~ '^1?9137389399' or
      exists(select from public.businesses x where x.id <> b.id and lower(btrim(x.email)) = lower(btrim(b.email))) or
      exists(select from public.business_claims x where x.business_id = b.id and x.status = 'approved')
    ) then
      raise exception 'Manual review required';
    end if;
    old_owner := b.owner_profile_id;
    update public.businesses set
      owner_profile_id = c.profile_id, verified = true, status = 'live',
      verification_state = case when verification_state = 'editor_verified' then 'editor_verified' else 'claimed' end,
      hero_image = coalesce(p_listing->>'hero_image', hero_image),
      gallery = case when p_listing ? 'gallery' then photos else gallery end,
      last_updated = now()
      where id = c.business_id returning * into b;
  end if;

  update public.profiles set role = 'business_owner' where id = c.profile_id and role = 'member';
  update public.auth_profiles set role = 'business_owner' where id = owner_auth and role = 'member';
  update public.business_claims set
    status = 'approved', business_id = b.id, business_slug = b.slug,
    category_slug = coalesce(p_listing->>'category_slug', category_slug),
    city = b.city, hero_image = b.hero_image, gallery = b.gallery, reviewed_at = now(),
    review_note = case when automatic then btrim(p_review_note)
      else p_actor_id::text || ' - ' || btrim(p_review_note) end
    where id = c.id;
  insert into public.business_edit_log (business_id, business_slug, profile_id, actor_role, changes)
    values (b.id, b.slug, coalesce(p_actor_id, c.profile_id), actor_role,
      jsonb_build_object('owner_profile_id', jsonb_build_object('from', old_owner, 'to', c.profile_id)));
  return 'approved';
end;
$$;
revoke all on function public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists(select from pg_roles where rolname = r) then
      execute format('revoke all on function public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb) from %I', r);
    end if;
  end loop;
  if exists(select from pg_roles where rolname = 'service_role') then
    grant execute on function public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb) to service_role;
  end if;
end;
$$;
