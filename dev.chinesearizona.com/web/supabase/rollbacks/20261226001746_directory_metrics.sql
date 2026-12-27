-- Retain counters outside the REST API. The listing inbox and click records
-- are independent of these aggregates.
do $$ begin
  drop function if exists public.record_directory_metric(text,text,text,text,text);
  drop function if exists public.directory_metric_report();
  create schema if not exists directory_metric_archive;
  revoke all on schema directory_metric_archive from public;
  alter table public.directory_metric_daily set schema directory_metric_archive;
end; $$;
