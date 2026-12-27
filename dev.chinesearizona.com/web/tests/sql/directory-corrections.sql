\ir directory-review-fixture.sql
\ir ../../supabase/migrations/20261225234137_directory_corrections.sql
alter table public.business_edit_log add constraint simulate_correction_audit_outage check (false);
set local role service_role;
do $test$
declare
  reviewer uuid := '00000000-0000-0000-0000-000000000001';
  member uuid := '00000000-0000-0000-0000-000000000002';
  report uuid;
  signature text := 'public.review_business_correction(uuid,uuid,text,text,text,jsonb)';
begin
  assert not has_function_privilege('anon', signature, 'execute');
  assert not has_function_privilege('authenticated', signature, 'execute');
  assert not has_table_privilege('anon', 'public.business_corrections', 'select');
  assert not has_table_privilege('authenticated', 'public.business_corrections', 'insert');
  insert into public.business_corrections (business_id, business_slug, field, observed_value, reader_note)
    select id, slug, 'address', to_jsonb(address), 'Untrusted text' from public.businesses returning id into report;
  assert (select address = 'Old address' from public.businesses);
  begin
    perform public.review_business_correction(report, member, 'address', 'applied', 'test evidence', '"New location"');
    assert false, 'nonstaff applied a change';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.review_business_correction(report, reviewer, 'address', 'applied', 'test evidence', '"New location"');
    assert false, 'audit outage went unnoticed';
  exception when check_violation then null;
  end;
  assert (select address = 'Old address' and lat = 33 from public.businesses);
  assert (select status = 'pending' from public.business_corrections where id = report);
end;
$test$;
reset role;
alter table public.business_edit_log drop constraint simulate_correction_audit_outage;
set local role service_role;
do $test$
declare
  reviewer uuid := '00000000-0000-0000-0000-000000000001';
  report uuid := (select id from public.business_corrections limit 1);
  state text;
  field_name text;
  replacement jsonb;
begin
  state := public.review_business_correction(report, reviewer, 'phone', 'applied', 'Wrong field', '"New location"');
  assert state = 'conflict';
  state := public.review_business_correction(report, reviewer, 'address', 'applied', 'Checked official site', '"New location"');
  assert state = 'applied';
  assert (select address = 'New location' and lat is null and lng is null from public.businesses);
  assert (select changes -> 'address' ->> 'from' = 'Old address' and changes -> 'address' ->> 'to' = 'New location'
    and changes ? 'lat' and changes ? 'lng' from public.business_edit_log);
  state := public.review_business_correction(report, reviewer, 'address', 'dismissed', 'Duplicate review', null);
  assert state = 'conflict';
  update public.business_corrections set next_review_at = now() - interval '1 day' where id = report;
  state := public.review_business_correction(report, reviewer, 'address', 'verified', 'Annual check', null);
  assert state = 'verified';
  assert (select count(*) = 2 from public.business_corrections);
  assert (select review_source = 'Checked official site' and next_review_at is null from public.business_corrections where id = report);
  assert (select next_review_at > now() from public.business_corrections where status = 'verified');

  insert into public.business_corrections (business_id, business_slug, field, observed_value, reader_note)
    select id, slug, 'phone', to_jsonb(phone), 'Untrusted note' from public.businesses returning id into report;
  update public.businesses set phone = '480-222-2222';
  state := public.review_business_correction(report, reviewer, 'phone', 'applied', 'Old details', '"480-444-4444"');
  assert state = 'conflict';
  state := public.review_business_correction(report, reviewer, 'phone', 'dismissed', 'Already updated', null);
  assert state = 'dismissed';
  assert (select phone = '480-222-2222' from public.businesses);

  for field_name, replacement in values
    ('phone', null::jsonb), ('website', '"https://shop.test"'::jsonb),
    ('menu_url', '"https://shop.test/menu"'::jsonb), ('languages', '["Mandarin","English"]'::jsonb),
    ('hours_json', '[{"label":"Monday","value":"09:00 - 15:00"}]'::jsonb)
  loop
    insert into public.business_corrections (business_id, business_slug, field, observed_value, reader_note)
      select id, slug, field_name, to_jsonb(b)->field_name, 'Please check this field'
        from public.businesses b returning id into report;
    state := public.review_business_correction(report, reviewer, field_name, 'applied', 'Confirmed with business', replacement);
    assert state = 'applied';
    assert (select to_jsonb(b)->field_name = coalesce(replacement, 'null'::jsonb) from public.businesses b);
  end loop;

  insert into public.business_corrections (business_id, business_slug, field, observed_value, reader_note)
    select id, slug, 'status', to_jsonb(status), 'Permanently closed' from public.businesses returning id into report;
  assert (select status = 'live' from public.businesses);
  state := public.review_business_correction(report, reviewer, 'status', 'applied', 'Official closure statement', '"suppressed"');
  assert state = 'applied';
  assert (select status = 'suppressed' from public.businesses);
  assert not exists (select from public.business_corrections where next_review_at is not null);
  assert (select count(*) = 7 from public.business_edit_log);
end;
$test$;
reset role;
\ir ../../supabase/rollbacks/20261225234137_directory_corrections.sql
do $$ begin
  assert to_regprocedure('public.review_business_correction(uuid,uuid,text,text,text,jsonb)') is null;
  assert to_regclass('public.business_corrections') is null;
  assert (select count(*) = 9 from directory_review_archive.business_corrections);
  assert (select count(*) = 7 from public.business_edit_log);
end; $$;
rollback;
