-- Run against the disposable local-directory.sh schema. The auth table in that
-- harness is a fixture. Only its owner and test auth process may write it.
begin;
grant select, insert, update on auth.users to supabase_auth_admin;
do $$
declare
  signature text := 'public.sync_auth_profile_from_auth_user()';
  r text;
begin
  foreach r in array array['anon','authenticated','directory_api','service_role','supabase_auth_admin'] loop
    assert not has_function_privilege(r, signature, 'execute');
  end loop;
  assert not has_table_privilege('supabase_auth_admin', 'public.profiles', 'update');
  assert not has_table_privilege('service_role', 'auth.users', 'update');
end $$;

set local role supabase_auth_admin;
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001','owner@directory.example',now(),'{"role":"member"}',
    '{"role":"admin","full_name":"Local Owner","owner_profile_id":"forged"}'),
  ('10000000-0000-0000-0000-000000000002','other@directory.example',now(),'{"role":"business_owner"}',
    '{"role":"moderator"}'),
  ('10000000-0000-0000-0000-000000000003','reviewer@directory.example',now(),'{"role":"moderator"}','{}');
reset role;
insert into public.profiles (slug, auth_user_id, name, name_zh_tw, role, city, bio_en, bio_zh_tw)
  select split_part(email,'@',1), id, 'Local', '測試', role, 'Mesa', '', '' from public.auth_profiles;

create function pg_temp.check_roles(expected text[]) returns void language plpgsql as $$
begin
  assert (select array_agg(role order by id) from public.auth_profiles) = expected, 'auth label mismatch';
  assert (select array_agg(role order by auth_user_id) from public.profiles) = expected, 'profile label mismatch';
end $$;
select pg_temp.check_roles(array['member','member','moderator']);

set local role service_role;
insert into public.businesses (slug, category_id, name_en, short_description_en, description_en, city, region, status)
  select 'test-shop', id, 'Test', '', '', 'Mesa','Mesa','live' from public.business_categories limit 1;
insert into public.business_claims (business_id, business_slug, profile_id, claimant_name, email)
  select b.id, b.slug, p.id, 'Local', 'owner@directory.example'
  from public.businesses b join public.profiles p on p.slug='owner' where b.slug='test-shop';
do $$
begin
  assert (select public.review_directory_claim(c.id, reviewer.id, null, null, 'Independent test review',
      jsonb_build_object('id', c.business_id, 'slug', c.business_slug, 'owner_profile_id', c.profile_id))
    from public.business_claims c join public.profiles reviewer on reviewer.slug='reviewer') = 'approved';
end $$;
reset role;
select pg_temp.check_roles(array['business_owner','member','moderator']);

-- A normal login touches auth.users without changing the signed member role.
set local role supabase_auth_admin;
update auth.users set email=email;
reset role;
select pg_temp.check_roles(array['business_owner','member','moderator']);
do $$ begin
  assert (select full_name='Local Owner' from public.auth_profiles where email='owner@directory.example');
  assert (select raw_app_meta_data='{"role":"member"}' from auth.users where email='owner@directory.example');
end $$;

update auth.users set raw_app_meta_data='{"role":"editor"}' where email='owner@directory.example';
select pg_temp.check_roles(array['editor','member','moderator']);
update auth.users set raw_app_meta_data='{}' where email='owner@directory.example';
update auth.users set raw_app_meta_data='{"role":" admin "}' where email='reviewer@directory.example';
select pg_temp.check_roles(array['business_owner','member','member']);

-- Historical approval stays attached to the original claimant. A hidden
-- listing still belongs to the current linked account.
update public.businesses set owner_profile_id=(select id from public.profiles where slug='other'), status='suppressed';
update auth.users set raw_app_meta_data='{"role":"member"}';
select pg_temp.check_roles(array['member','business_owner','member']);

\ir ../../supabase/rollbacks/20261226021735_verified_owner_role.sql
update auth.users set email=email;
do $$ begin
  assert (select role='member' from public.auth_profiles where email='other@directory.example');
  assert (select role='business_owner' from public.profiles where slug='other');
end $$;
\ir ../../supabase/migrations/20261226021735_verified_owner_role.sql
update auth.users set email=email;
select pg_temp.check_roles(array['member','business_owner','member']);
update public.businesses set owner_profile_id=null;
update auth.users set email=email;
select pg_temp.check_roles(array['member','member','member']);
rollback;
