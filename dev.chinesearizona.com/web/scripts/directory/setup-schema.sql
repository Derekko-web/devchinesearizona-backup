-- Application schema for an empty cluster after local auth migrations.
-- Use a cluster/database owner with permission to install pg_trgm and pgcrypto.
\set ON_ERROR_STOP on
begin;
do $$
begin
  if exists (select from pg_tables where schemaname = 'public')
    or to_regclass('auth.users') is null
    or to_regprocedure('auth.uid()') is null
    or not exists (select from pg_roles where rolname = 'directory_api' and not rolsuper and not rolbypassrls) then
    raise exception 'Expected empty application schema, local roles and migrated auth.';
  end if;
end $$;

\ir ../../supabase/migrations/20260416_setup_auth_profiles.sql
\ir ../../supabase/migrations/20260417_setup_directory_schema.sql
\ir ../../supabase/migrations/20260417_enable_directory_rls.sql
-- Only this column is needed from the unrelated shop migration.
alter table public.profiles
  add column if not exists auth_user_id uuid unique references auth.users(id) on delete set null;
\ir ../../supabase/migrations/20260417_setup_discover_arizona.sql
\ir ../../supabase/migrations/20260417_discover_arizona_policies.sql
\ir ../../supabase/migrations/20260418_setup_arizona_radar.sql
-- The news reader supports the Chinese language news lane in both tables.
alter table public.radar_candidates drop constraint radar_candidates_lane_check,
   add constraint radar_candidates_lane_check check (lane in ('chinese','housing','openings','community','official','social'));
alter table public.radar_articles drop constraint radar_articles_lane_check,
   add constraint radar_articles_lane_check check (lane in ('chinese','housing','openings','community','official','social'));
-- A copy target receives the original category UUIDs.
\if :{?copy_target}
-- The preceding schema file seeds a default on a new, empty cluster.
-- Preserve the actual source setting in the copy instead.
delete from public.radar_job_controls where id = true;
\else
update public.radar_job_controls set paused = true;
\ir ../../supabase/migrations/20260419_add_faith_community_category.sql
\endif
\ir ../../supabase/migrations/20260419_setup_directory_ads.sql
\ir ../../supabase/migrations/20260420_add_business_claim_images.sql
\ir ../../supabase/migrations/20260531_restrict_profile_role_updates.sql
\ir ../../supabase/migrations/20261125_setup_business_leads.sql
\ir ../../supabase/migrations/20261126_add_business_bilingual_details.sql
\ir ../../supabase/migrations/20261126_setup_listing_plans.sql
\ir ../../supabase/migrations/20261127_setup_advertise_inquiries.sql
\ir ../../supabase/migrations/20261127_setup_newsletter_subscribers.sql
\ir ../../supabase/migrations/20261129_add_business_claim_review_note.sql
\ir ../../supabase/migrations/20261129_add_business_profession.sql
\ir ../../supabase/migrations/20261130_add_business_edit_log.sql
\ir ../../supabase/migrations/20261225234137_directory_corrections.sql
\ir ../../supabase/migrations/20261225234810_approve_directory_claim.sql
\ir ../../supabase/migrations/20261226001356_directory_checkout_receipts.sql
\ir ../../supabase/migrations/20261226001746_directory_metrics.sql
\ir ../../supabase/migrations/20261226021735_verified_owner_role.sql
\if :{?copy_target}
\else
\ir categories.sql
\endif
\ir local-permissions.sql
commit;
