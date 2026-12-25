\ir directory-review-fixture.sql
\ir ../../supabase/migrations/20261225234810_approve_directory_claim.sql

-- An audit sink failure must undo the listing, both role upgrades and the review.
alter table public.business_edit_log add constraint simulate_audit_outage check (false);
set local role service_role;
do $test$
declare
  admin_id uuid := '00000000-0000-0000-0000-000000000001';
  owner_id uuid := '00000000-0000-0000-0000-000000000002';
  auth_id uuid := '10000000-0000-0000-0000-000000000002';
  target uuid := '30000000-0000-0000-0000-000000000001';
  claim uuid;
  listing jsonb := jsonb_build_object('id', target, 'slug', 'test-shop', 'owner_profile_id', owner_id);
  signature text := 'public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb)';
begin
  assert not has_function_privilege('anon', signature, 'execute');
  assert not has_function_privilege('authenticated', signature, 'execute');
  insert into public.business_claims (business_id, business_slug, profile_id, claimant_name, email)
    values (target, 'test-shop', owner_id, 'Owner', 'private@verification.test') returning id into claim;
  begin
    perform public.review_directory_claim(claim, admin_id, null, null, 'Official contact confirmed', listing);
    assert false, 'audit outage ignored';
  exception when check_violation then null;
  end;
  assert (select status = 'pending' from public.business_claims where id = claim);
  assert (select owner_profile_id is null from public.businesses where id = target);
  assert (select role = 'member' from public.profiles where id = owner_id);
  assert (select role = 'member' from public.auth_profiles where id = auth_id);
end;
$test$;
reset role;
alter table public.business_edit_log drop constraint simulate_audit_outage;

set local role service_role;
do $test$
declare
  admin_id uuid := '00000000-0000-0000-0000-000000000001';
  owner_id uuid := '00000000-0000-0000-0000-000000000002';
  auth_id uuid := '10000000-0000-0000-0000-000000000002';
  target uuid := '30000000-0000-0000-0000-000000000001';
  claim uuid := (select id from public.business_claims limit 1);
  listing jsonb := jsonb_build_object('id', target, 'slug', 'test-shop', 'owner_profile_id', owner_id);
  decision text;
begin
  begin
    perform public.review_directory_claim(claim, owner_id, null, null, 'Untrusted reviewer', listing);
    assert false, 'nonstaff review';
  exception when raise_exception then null;
  end;
  begin
    perform public.review_directory_claim(claim, null, auth_id, 'private@verification.test', 'auto: typed email', listing);
    assert false, 'typed email accepted';
  exception when raise_exception then null;
  end;
  update public.businesses set phone = '+1 (913) 738-9399' where id = target;
  begin
    perform public.review_directory_claim(claim, null, auth_id, 'owner@shop.test', 'auto: vendor', listing);
    assert false, 'vendor contact accepted';
  exception when raise_exception then null;
  end;
  update public.businesses set phone = null where id = target;
  insert into public.businesses (slug, category_id, name_en, short_description_en, description_en, city, region, email, status)
    select 'duplicate', category_id, 'Duplicate', '', '', city, region, ' OWNER@SHOP.TEST ', 'suppressed'
    from public.businesses where id = target;
  begin
    perform public.review_directory_claim(claim, null, auth_id, 'owner@shop.test', 'auto: shared', listing);
    assert false, 'shared email accepted';
  exception when raise_exception then null;
  end;
  update public.businesses set email = null where slug = 'duplicate';
  decision := public.review_directory_claim(claim, null, auth_id, 'owner@shop.test', 'auto: verified', listing);
  assert decision = 'approved';
  assert (select status = 'approved' and review_note = 'auto: verified' from public.business_claims where id = claim);
  assert (select verification_state = 'claimed' and owner_profile_id = owner_id from public.businesses where id = target);
  assert (select role = 'business_owner' from public.profiles where id = owner_id);
  assert (select role = 'business_owner' from public.auth_profiles where id = auth_id);
  begin
    perform public.review_directory_claim(claim, admin_id, null, null, 'Duplicate review', null);
    assert false, 'duplicate review accepted';
  exception when raise_exception then null;
  end;

  insert into public.business_claims (profile_id, business_name, claimant_name, email, details)
    values (owner_id, 'Test ramen', 'Owner', 'private@verification.test', 'Private notes') returning id into claim;
  listing := jsonb_build_object(
    'slug', 'new-ramen', 'owner_profile_id', owner_id, 'name_en', 'Test ramen',
    'category_id', '20000000-0000-0000-0000-000000000001', 'city', 'Phoenix',
    'description_en', 'Ramen in Phoenix.', 'short_description_en', 'Ramen in Phoenix.',
    'hero_image', 'https://shop.test/hero.jpg', 'gallery', jsonb_build_array('https://shop.test/gallery.jpg'));
  decision := public.review_directory_claim(claim, admin_id, null, null, 'Confirmed by owner', listing);
  assert decision = 'approved';
  assert (select status = 'live' and email is null and verification_state = 'claimed' and owner_profile_id = owner_id
    and description_en = 'Ramen in Phoenix.' and gallery[1] = 'https://shop.test/gallery.jpg'
    from public.businesses where slug = 'new-ramen');
  assert (select count(*) = 2 from public.business_edit_log);
  update public.businesses set status = 'pending_review' where slug = 'duplicate' returning id into target;
  insert into public.business_claims (business_id, business_slug, profile_id, claimant_name, email)
    values (target, 'duplicate', owner_id, 'Owner', 'private@verification.test') returning id into claim;
  listing := jsonb_build_object('id', target, 'slug', 'duplicate', 'owner_profile_id', owner_id);
  decision := public.review_directory_claim(claim, admin_id, null, null, 'Staff verified', listing);
  assert decision = 'approved';
  assert (select status = 'live' and owner_profile_id = owner_id and verification_state = 'claimed'
    from public.businesses where id = target);
  insert into public.business_claims (claimant_name, email) values ('Unlinked', 'contact@shop.test') returning id into claim;
  decision := public.review_directory_claim(claim, admin_id, null, null, 'Unverified', null);
  assert decision = 'rejected';
  assert (select status = 'rejected' and reviewed_at is not null from public.business_claims where id = claim);
end;
$test$;
reset role;

\ir ../../supabase/rollbacks/20261225234810_approve_directory_claim.sql
do $$ begin
  assert to_regprocedure('public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb)') is null;
  assert (select count(*) = 3 from public.business_edit_log);
end; $$;
rollback;
