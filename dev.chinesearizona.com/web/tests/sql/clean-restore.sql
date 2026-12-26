-- Used only after restoring the local-directory.sh synthetic copy.
-- Verify protected rows through boolean assertions. Never print a row.
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts = on;
do $$
begin
  assert inet_server_addr() is null and current_database()='cold_copy';
  assert (select count(*) from auth.users)=2;
  assert (select count(*) from auth.identities i join auth.users u on i.user_id=u.id
    where i.provider='email' and u.email_confirmed_at is not null
      and u.encrypted_password='test-only-marker' and u.confirmation_token='' and u.recovery_token='')=2;
  assert not exists(select from auth.sessions);
  assert not exists(select from auth.refresh_tokens);
  assert not exists(select from auth.one_time_tokens);
  assert (select count(*) from public.auth_profiles)=2;
  assert exists(select from public.auth_profiles p join auth.users u on p.id=u.id
    where u.email='staff@directory.example' and p.role='editor');
  assert (select count(*) from public.businesses)=1;
  assert (select count(*) from public.business_claims)=1;
  assert exists(select from public.businesses b join public.profiles p on b.owner_profile_id=p.id
    join auth.users u on p.auth_user_id=u.id
    join public.business_claims c on c.profile_id=p.id and c.business_id=b.id and c.business_slug=b.slug
    where c.status='approved' and u.email='owner@directory.example' and p.name_zh_tw='業主'
      and p.role='business_owner' and b.slug='rehearsal');
  assert pg_get_userbyid((select nspowner from pg_namespace where nspname='auth'))='supabase_auth_admin';
  assert pg_has_role('directory_api','service_role','MEMBER');
  assert not pg_has_role('directory_api','service_role','USAGE');
  assert not exists(select from pg_roles where rolname in ('anon','authenticated','service_role',
    'directory_api','supabase_auth_admin') and (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb));
  assert not has_schema_privilege('anon','public','usage');
  assert not has_schema_privilege('authenticated','public','usage');
  assert not has_schema_privilege('service_role','auth','usage');
  assert not has_table_privilege('supabase_auth_admin','public.profiles','update');
end $$;
-- Exercise the restored trigger, including loss of the last business.
update auth.users set raw_user_meta_data='{"role":"admin"}' where email='owner@directory.example';
do $$
begin
  assert (select role from public.auth_profiles where email='owner@directory.example')='business_owner';
  assert (select role from public.profiles where slug='owner')='business_owner';
end $$;
update public.businesses set owner_profile_id=null;
update auth.users set raw_user_meta_data='{"role":"editor"}' where email='owner@directory.example';
do $$
begin
  assert (select role from public.auth_profiles where email='owner@directory.example')='member';
  assert (select role from public.profiles where slug='owner')='member';
end $$;
rollback;
