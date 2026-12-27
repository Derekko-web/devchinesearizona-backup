-- Run only in an empty disposable PostgreSQL database.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create role service_role bypassrls;
\ir ../../supabase/migrations/20261226001746_directory_metrics.sql
set local role service_role;
do $test$
declare
  r text;
  signature text := 'public.record_directory_metric(text,text,text,text,text)';
begin
  foreach r in array array['anon', 'authenticated'] loop
    assert not has_function_privilege(r, signature, 'execute');
    assert not has_function_privilege(r, 'public.directory_metric_report()', 'execute');
    assert not has_table_privilege(r, 'public.directory_metric_daily', 'select, insert, update');
  end loop;
  assert public.directory_metric_report() = '[]'::jsonb;
  perform public.record_directory_metric('search_empty','zh','directory','partner','newcomers');
  perform public.record_directory_metric('search_empty','zh','directory','partner','newcomers');
  insert into public.directory_metric_daily (metric_day,action,locale,surface,source,campaign,total)
    values ((now() at time zone 'America/Phoenix')::date - 40,'search_empty','zh','directory','partner','newcomers',10);
  assert jsonb_array_length(public.directory_metric_report()) = 1;
  assert public.directory_metric_report()->0->>'total' = '2';
  perform public.record_directory_metric('inquiry_saved','en','listing','untagged','none');
  assert jsonb_array_length(public.directory_metric_report()) = 2;
  begin
    perform public.record_directory_metric('search_empty','zh','/business?q=test','partner','newcomers');
    assert false, 'free-form path accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.record_directory_metric('search_empty','zh','directory','test@example.com','newcomers');
    assert false, 'free-form source accepted';
  exception when check_violation then null;
  end;
end;
$test$;
reset role;
\ir ../../supabase/rollbacks/20261226001746_directory_metrics.sql
do $$ begin
  assert to_regclass('public.directory_metric_daily') is null;
  assert to_regprocedure('public.directory_metric_report()') is null;
  assert (select count(*) = 3 from directory_metric_archive.directory_metric_daily);
end; $$;
\ir ../../supabase/migrations/20261226001746_directory_metrics.sql
set local role service_role;
do $$ begin
  assert (select count(*) = 3 from public.directory_metric_daily);
  perform public.record_directory_metric('call_tap','en','guides','qr','newcomers');
  assert exists (select from public.directory_metric_daily where action='call_tap' and surface='guides');
end; $$;
reset role;
\ir ../../supabase/rollbacks/20261226001746_directory_metrics.sql
do $$ begin
  assert to_regclass('public.directory_metric_daily') is null;
  assert (select count(*) = 4 from directory_metric_archive.directory_metric_daily);
end; $$;
rollback;
