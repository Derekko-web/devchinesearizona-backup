-- First step in a dedicated, empty PostgreSQL cluster only. No passwords,
-- existing roles, permissive host rules, browser logins or BYPASSRLS.
\set ON_ERROR_STOP on
begin;
do $$
begin
  if exists (select from pg_roles where rolname in
    ('anon','authenticated','service_role','directory_api','supabase_auth_admin'))
    or exists (select from pg_tables where schemaname in ('public','auth'))
    or to_regnamespace('auth') is not null then
    raise exception 'Use a new private cluster. This is not a hosted-project migration.';
  end if;
end $$;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin noinherit nobypassrls;
create role directory_api login noinherit nobypassrls;
grant service_role to directory_api;
create role supabase_auth_admin login noinherit nobypassrls;
create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
revoke create on schema public from public;
revoke all on schema auth from public;
alter default privileges for role supabase_auth_admin in schema auth revoke execute on functions from public;
commit;
