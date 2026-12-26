-- Gate checkout before rollback. Preserve payment history for reconciliation
-- and restore it automatically when reapplying the migration.
do $$ begin
  drop function if exists public.record_directory_ad_event(jsonb);
  drop function if exists public.apply_directory_checkout(jsonb);
  drop function if exists public.directory_contract_mode(text);
  create schema if not exists directory_review_archive;
  revoke all on schema directory_review_archive from public;
  alter table public.directory_checkout_receipts set schema directory_review_archive;
end $$;
