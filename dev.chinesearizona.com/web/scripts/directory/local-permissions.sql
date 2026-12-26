-- Run ONLY inside setup-schema.sql on a dedicated local installation.
-- The app reaches this role only through an owner-only Unix socket.
-- Never apply these privileges to a hosted project with a public REST API.
revoke all on all tables in schema public from public, anon, authenticated, service_role;
revoke all on all sequences in schema public from public, anon, authenticated, service_role;
revoke execute on all functions in schema public from public, anon, authenticated, service_role;
revoke all on schema public from public, anon, authenticated;
grant usage on schema public to service_role, directory_api;
alter default privileges revoke execute on functions from public;
grant select on public.business_categories, public.auth_profiles to service_role;
grant update (role) on public.auth_profiles to service_role;
grant select, insert, update (total) on public.directory_metric_daily to service_role;
grant select, insert on public.reports, public.business_edit_log, public.directory_ad_events to service_role;
grant select, insert, update on
  public.profiles, public.businesses, public.business_claims, public.business_corrections,
  public.business_contact_clicks, public.business_inquiries, public.advertise_inquiries,
  public.directory_checkout_receipts, public.newsletter_subscribers, public.directory_listing_plans, public.directory_ad_campaigns,
  public.discover_articles, public.discover_video_candidates, public.radar_articles,
  public.radar_candidates, public.radar_job_controls, public.radar_runs, public.radar_source_controls
  to service_role;
grant execute on function
  public.business_lead_counts(timestamptz, uuid[]),
  public.apply_directory_checkout(jsonb),
  public.record_directory_ad_event(jsonb),
  public.directory_contract_mode(text),
  public.record_directory_metric(text,text,text,text,text),
  public.directory_metric_report(),
  public.review_business_correction(uuid, uuid, text, text, text, jsonb),
  public.review_directory_claim(uuid, uuid, uuid, text, text, jsonb),
  public.newsletter_subscribe(text, text, text, text, text),
  public.newsletter_unsubscribe(text)
  to service_role;

do $$
declare t record;
begin
  for t in
    select relname as tablename from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity and
      has_table_privilege('service_role', oid, 'SELECT')
  loop
    execute format('create policy directory_backend on public.%I for all to service_role using (true) with check (true)', t.tablename);
  end loop;
  if has_schema_privilege('service_role', 'auth', 'usage')
    or has_table_privilege('service_role','public.business_edit_log','update')
    or has_table_privilege('service_role','public.businesses','delete')
    or has_table_privilege('service_role','public.directory_ad_events','update')
    or has_table_privilege('directory_api','public.businesses','select')
    or has_schema_privilege('authenticated','public','usage')
    or has_schema_privilege('anon','public','usage') then
    raise exception 'Local privilege check failed.';
  end if;
end $$;

-- Capability probe only. This makes no test submissions and reports no counts.
create function public.directory_write_ready() returns boolean
-- Volatile asks PostgREST for a writable transaction, even though the probe
-- itself changes nothing. Stable RPCs always execute in a read-only transaction.
language sql volatile security invoker set search_path = '' as $$
  select current_user = 'service_role'
    and not pg_is_in_recovery() and current_setting('transaction_read_only') = 'off'
    and not has_schema_privilege(current_user, 'auth', 'usage')
    and has_function_privilege(current_user, 'public.review_business_correction(uuid,uuid,text,text,text,jsonb)', 'execute')
    and has_function_privilege(current_user, 'public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb)', 'execute')
    and has_function_privilege(current_user, 'public.apply_directory_checkout(jsonb)', 'execute')
    and has_function_privilege(current_user, 'public.record_directory_ad_event(jsonb)', 'execute')
    and has_function_privilege(current_user, 'public.directory_contract_mode(text)', 'execute')
    and has_function_privilege(current_user, 'public.newsletter_subscribe(text,text,text,text,text)', 'execute')
    and has_function_privilege(current_user, 'public.newsletter_unsubscribe(text)', 'execute')
    and public.apply_directory_checkout('{"action":"ready"}'::jsonb) = 'ready_v2'
    and has_function_privilege(current_user, 'public.record_directory_metric(text,text,text,text,text)', 'execute')
    and has_function_privilege(current_user, 'public.directory_metric_report()', 'execute')
    and has_column_privilege(current_user, 'public.directory_metric_daily', 'total', 'UPDATE')
    and not exists (
      select from unnest(array['businesses','business_inquiries','business_claims',
        'business_corrections','advertise_inquiries','profiles','business_edit_log','directory_checkout_receipts',
        'directory_listing_plans','directory_metric_daily','directory_ad_events',
        'directory_ad_campaigns','newsletter_subscribers']) as expected(name)
      left join pg_class c on c.relnamespace = 'public'::regnamespace and c.relname = expected.name
      where c.oid is null or not c.relrowsecurity or not has_table_privilege(current_user, c.oid, 'INSERT')
        or not has_table_privilege(current_user, c.oid, 'SELECT')
        or (expected.name not in ('business_edit_log','directory_metric_daily','directory_ad_events') and not has_table_privilege(current_user, c.oid, 'UPDATE'))
        or not exists (select from pg_policy where polrelid = c.oid and polname = 'directory_backend')
    );
$$;
revoke all on function public.directory_write_ready() from public, anon, authenticated;
grant execute on function public.directory_write_ready() to service_role;
