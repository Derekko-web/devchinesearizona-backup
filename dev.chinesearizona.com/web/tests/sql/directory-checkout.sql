\ir directory-checkout-fixture.sql

-- In one helper exercise the actual two database calls surrounding the SDK.
create function pg_temp.reserve(p jsonb) returns text language plpgsql security invoker as $$
declare result text;
begin
  result := public.apply_directory_checkout((p - 'session_id') || '{"action":"prepare"}');
  if result <> 'created' then return result; end if;
  return public.apply_directory_checkout(p || '{"action":"bind"}');
end $$;
set local role service_role;

do $test$
declare
  base jsonb := jsonb_build_object('action','prepare','kind','listing_plan','mode','test','eligible',true,
    'business_id','30000000-0000-0000-0000-000000000001','business_slug','test-shop',
    'owner_profile_id','00000000-0000-0000-0000-000000000002',
    'expires_at',now() + interval '30 minutes');
  plan jsonb := base || '{"plan_id":"sponsored-category","scope_category":"dining","billing_interval":"month","founding":true,"amount_cents":2950}'::jsonb;
  first_plan jsonb := plan || '{"session_id":"cs_test_month","checkout_ref":"first"}';
  settled jsonb := first_plan || '{"action":"paid","payment_intent_id":"pi_month"}';
  second_plan jsonb := plan || '{"session_id":"cs_test_year","checkout_ref":"second","billing_interval":"year","amount_cents":29500}';
  ad jsonb := base || '{"kind":"directory_ad","scope_city":"Phoenix","scope_category":"dining","amount_cents":10000}'::jsonb;
  original jsonb := ad || '{"session_id":"cs_test_ad","checkout_ref":"ad"}';
  topup jsonb;
  receipt jsonb;
  campaign uuid;
  first_end timestamptz;
  signature text := 'public.apply_directory_checkout(jsonb)';
begin
  assert not has_function_privilege('anon', signature, 'execute');
  assert not has_function_privilege('authenticated', signature, 'execute');
  assert not has_table_privilege('anon', 'public.directory_checkout_receipts', 'select');
  assert not has_table_privilege('authenticated', 'public.directory_checkout_receipts', 'insert');
  assert current_user = 'service_role' and not (select rolbypassrls from pg_roles where rolname = current_user);
  assert not has_function_privilege('anon', 'public.record_directory_ad_event(jsonb)', 'execute');
  assert not has_function_privilege('authenticated', 'public.record_directory_ad_event(jsonb)', 'execute');
  assert not has_function_privilege('authenticated', 'public.directory_contract_mode(text)', 'execute');
  assert not has_table_privilege(current_user, 'public.directory_ad_events', 'update');
  assert public.apply_directory_checkout('{"action":"ready"}') = 'ready_v2';
  assert public.directory_contract_mode(null) = 'live';
  assert public.directory_contract_mode('other') is null;
  assert public.apply_directory_checkout(settled) = 'ignored', 'unsolicited checkout';
  assert pg_temp.reserve(first_plan) = 'created';
  assert pg_temp.reserve(second_plan) = 'busy', 'a second session could still be paid';
  assert public.apply_directory_checkout(first_plan || '{"action":"bind","session_id":"cs_test_rogue"}') = 'ignored';
  update public.directory_checkout_receipts set expires_at = now() - interval '1 minute';
  assert pg_temp.reserve(second_plan) = 'busy', 'clock alone released an unconfirmed order';
  assert public.apply_directory_checkout(settled || '{"action":"pending"}') = 'pending';
  assert public.apply_directory_checkout(settled || '{"action":"cancelled"}') = 'pending';
  assert pg_temp.reserve(second_plan) = 'busy', 'second payment requested before delayed settlement';
  assert public.apply_directory_checkout(settled || '{"mode":"live"}') = 'ignored';
  assert not exists (select from public.directory_listing_plans);
  begin
    perform public.apply_directory_checkout(settled || '{"amount_cents":1}');
    assert false, 'underpayment accepted';
  exception when raise_exception then null;
  end;
  assert public.apply_directory_checkout(settled) = 'saved';
  assert public.apply_directory_checkout(settled) = 'duplicate';
  assert public.apply_directory_checkout(settled || '{"action":"pending"}') = 'duplicate';
  assert (select count(*) = 1 from public.directory_listing_plans);
  assert (select starts_at = now() and ends_at = now() + interval '1 month' and amount_cents = 2950
    from public.directory_listing_plans);
  select ends_at into first_end from public.directory_listing_plans;

  assert pg_temp.reserve(second_plan) = 'created';
  begin
    -- Even a failure after writing a plan must roll that plan back atomically.
    perform public.apply_directory_checkout(second_plan || '{"action":"paid","payment_intent_id":"pi_month"}');
    assert false, 'two sessions used the same intent';
  exception when unique_violation then null;
  end;
  assert (select count(*) = 1 from public.directory_listing_plans);
  assert (select state = 'created' from public.directory_checkout_receipts where session_id = 'cs_test_year');
  assert public.apply_directory_checkout(second_plan || '{"action":"paid","payment_intent_id":"pi_year"}') = 'saved';
  assert (select starts_at = first_end and ends_at = first_end + interval '1 year' from public.directory_listing_plans
    where stripe_checkout_session_id = 'cs_test_year');

  assert public.apply_directory_checkout(settled || '{"action":"refund","refunded_cents":100}') = 'partial_refund';
  assert (select status = 'active' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_test_month');
  assert public.apply_directory_checkout(settled || '{"action":"refund","refunded_cents":2950}') = 'refunded';
  assert public.apply_directory_checkout(settled) = 'refunded';
  assert (select status = 'cancelled' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_test_month');
  assert (select status = 'active' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_test_year');

  receipt := plan || '{"session_id":"cs_test_late","checkout_ref":"late"}';
  assert pg_temp.reserve(receipt) = 'created';
  update public.businesses set owner_profile_id = null;
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_late"}') = 'review';
  assert (select count(*) = 2 from public.directory_listing_plans);
  update public.businesses set owner_profile_id = '00000000-0000-0000-0000-000000000002';
  begin
    perform pg_temp.reserve(original || '{"eligible":false}');
    assert false, 'editorial hold bypassed';
  exception when raise_exception then null;
  end;
  assert pg_temp.reserve(original) = 'created';
  assert public.apply_directory_checkout(original || '{"action":"pending"}') = 'pending';
  assert not exists (select from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(original || '{"action":"paid","payment_intent_id":"pi_ad"}') = 'saved';
  select id into campaign from public.directory_ad_campaigns;
  assert (select status = 'active' and remaining_budget_cents = 10000 and ends_at = now() + interval '30 days'
    from public.directory_ad_campaigns);
  update public.directory_ad_campaigns set status = 'paused', remaining_budget_cents = 9400;
  topup := ad || jsonb_build_object('session_id','cs_test_top','checkout_ref','top','campaign_id',campaign);
  assert pg_temp.reserve(topup) = 'created';
  assert public.apply_directory_checkout(topup || '{"action":"paid","payment_intent_id":"pi_top"}') = 'saved';
  assert public.apply_directory_checkout(original || '{"action":"paid","payment_intent_id":"pi_ad"}') = 'duplicate';
  assert public.apply_directory_checkout(topup || '{"action":"paid","payment_intent_id":"pi_top"}') = 'duplicate';
  assert (select status = 'paused' and budget_cents = 20000 and remaining_budget_cents = 19400 from public.directory_ad_campaigns);
  begin
    -- A legacy campaign imported with mixed identifiers needs reconciliation.
    update public.directory_ad_campaigns set stripe_checkout_session_id = 'cs_live_other';
    perform public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":2500}');
    assert false, 'test refund debited live credit';
  exception when raise_exception then null;
  end;
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":2500}') = 'partial_refund';
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":100}') = 'duplicate';
  assert (select status = 'paused' and remaining_budget_cents = 16900 from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":10000}') = 'refunded';
  assert (select status = 'paused' and remaining_budget_cents = 9400 from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(topup || '{"action":"refund","payment_intent_id":"pi_top","refunded_cents":10000}') = 'refunded';
  assert (select status = 'cancelled' and remaining_budget_cents = 0 from public.directory_ad_campaigns);

  begin
    perform pg_temp.reserve(topup || '{"session_id":"cs_test_closed","checkout_ref":"closed"}');
    assert false, 'closed campaign reactivated';
  exception when raise_exception then null;
  end;
  receipt := ad || '{"session_id":"cs_test_refund","checkout_ref":"refund"}';
  assert pg_temp.reserve(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"refund","payment_intent_id":"pi_early","refunded_cents":10000}') = 'refunded';
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_early"}') = 'refunded';
  receipt := ad || '{"session_id":"cs_test_failed","checkout_ref":"fail"}';
  assert pg_temp.reserve(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"failed"}') = 'failed';
  assert public.apply_directory_checkout(receipt || '{"action":"pending"}') = 'failed';
  receipt := ad || '{"session_id":"cs_test_expired","checkout_ref":"expired"}';
  assert pg_temp.reserve(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"cancelled"}') = 'cancelled';
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_expired"}') = 'cancelled';
  assert (select count(*) = 1 from public.directory_ad_campaigns);
  assert (select not featured and not sponsored and not verified and rating = 0 from public.businesses);
end;
$test$;
-- Force a failure after the event insert. No ledger row may survive if
-- debiting its campaign failed. Exercise the same exact key on the retry.
savepoint ledger;
reset role;
alter table public.directory_ad_campaigns add constraint fixture_debit check (remaining_budget_cents <> 600);
set local role service_role;
do $test$
declare
  campaign uuid;
  event jsonb;
begin
  insert into public.directory_ad_campaigns (
    business_id,owner_profile_id,status,budget_cents,remaining_budget_cents,cost_per_click_cents,
    scope_city,scope_category,starts_at,ends_at,stripe_checkout_session_id
  ) values (
    '30000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',
    'active',10000,900,300,'Phoenix','dining',now(),now() + interval '30 days','cs_live_legacy'
  ) returning id into campaign;
  event := jsonb_build_object(
    'campaign_id',campaign,'business_id','30000000-0000-0000-0000-000000000001','business_slug','test-shop',
    'owner_profile_id','00000000-0000-0000-0000-000000000002','page_path','/business','event_type','click',
    'scope_city','Phoenix','scope_category','dining','mode','live','dedupe_key','visitor-a','cost_cents',1
  );
  assert public.record_directory_ad_event(event || '{"mode":"test"}') = 'ignored';
  assert public.record_directory_ad_event(event || '{"scope_category":"other"}') = 'ignored';
  assert public.record_directory_ad_event(event || '{"scope_city":"Mesa"}') = 'ignored';
  update public.businesses set owner_profile_id = null;
  assert public.record_directory_ad_event(event) = 'ignored';
  update public.businesses set owner_profile_id = '00000000-0000-0000-0000-000000000002', verification_state = 'unverified';
  assert public.record_directory_ad_event(event) = 'ignored';
  update public.businesses set verification_state = 'claimed';
  begin
    perform public.record_directory_ad_event(event);
    assert false, 'billing failure did not roll back';
  exception when check_violation then null;
  end;
  assert not exists (select from public.directory_ad_events);
  assert (select remaining_budget_cents = 900 from public.directory_ad_campaigns where id = campaign);
  update public.directory_ad_campaigns set remaining_budget_cents = 650 where id = campaign;
  assert public.record_directory_ad_event(event) = 'billed';
  assert public.record_directory_ad_event(event) = 'duplicate';
  assert public.record_directory_ad_event(event || '{"event_type":"impression","dedupe_key":"impression"}') = 'recorded';
  assert public.record_directory_ad_event(event || '{"dedupe_key":"visitor-b"}') = 'billed';
  assert public.record_directory_ad_event(event || '{"dedupe_key":"visitor-c"}') = 'ignored';
  assert (select count(*) = 3 and sum(cost_cents) = 600 from public.directory_ad_events);
  assert (select cost_cents = 0 from public.directory_ad_events where event_type = 'impression');
  assert (select remaining_budget_cents = 50 and status = 'exhausted' from public.directory_ad_campaigns where id = campaign);
  begin
    perform pg_temp.reserve(event || jsonb_build_object('kind','directory_ad','eligible',true,'mode','test',
      'checkout_ref','other-mode','session_id','cs_test_other','amount_cents',10000,'expires_at',now() + interval '31 minutes'));
    assert false, 'test checkout could top up a live campaign';
  exception when raise_exception then null;
  end;
end $test$;
rollback to savepoint ledger;

-- If a bind request was lost, a signed event for that same reference may
-- settle exactly once. An already settled test term cannot defer a live term.
savepoint binding;
do $test$
declare
  request jsonb := jsonb_build_object('action','prepare','kind','listing_plan','mode','live','eligible',true,
    'owner_profile_id','00000000-0000-0000-0000-000000000002','plan_id','sponsored-category',
    'business_id','30000000-0000-0000-0000-000000000001','business_slug','test-shop','checkout_ref','held',
    'scope_category','dining','billing_interval','month','founding',false,'amount_cents',5900,
    'expires_at',now() + interval '31 minutes');
  paid jsonb := request || '{"action":"paid","session_id":"cs_live_held","payment_intent_id":"pi_held"}';
begin
  assert public.apply_directory_checkout(request) = 'created';
  assert public.apply_directory_checkout(request || '{"checkout_ref":"another"}') = 'busy';
  assert public.apply_directory_checkout(paid || '{"session_id":"cs_test_mismatch"}') = 'ignored';
  begin
    perform public.apply_directory_checkout(paid || '{"billing_interval":"year"}');
    assert false, 'modified order was accepted before bind';
  exception when raise_exception then null;
  end;
  assert public.apply_directory_checkout(paid) = 'saved';
  assert public.apply_directory_checkout(paid) = 'duplicate';
  assert public.apply_directory_checkout(paid || '{"session_id":"cs_live_second"}') = 'ignored';
  assert (select starts_at = now() and ends_at = now() + interval '1 month' from public.directory_listing_plans
    where stripe_checkout_session_id = 'cs_live_held');
  assert public.apply_directory_checkout(request || '{"checkout_ref":"ambiguous"}') = 'created';
  assert public.apply_directory_checkout(request ||
    '{"action":"cancelled","checkout_ref":"ambiguous","session_id":"cs_live_closed"}') = 'cancelled';
  assert public.apply_directory_checkout(request || '{"checkout_ref":"retry"}') = 'created';
  assert public.apply_directory_checkout(request ||
    '{"action":"mock","mode":"mock","checkout_ref":"fixture","session_id":"mock_fixture","payment_intent_id":"mock_pi_fixture"}') = 'saved';
  assert (select starts_at = now() from public.directory_listing_plans where stripe_checkout_session_id = 'mock_fixture');
end $test$;
rollback to savepoint binding;

-- One existing paid term, one pending transfer and one active checkout
-- exhaust the three spots. Releasing a spot must preserve the other holds.
savepoint capacity;
insert into public.businesses (slug, category_id, owner_profile_id, name_en, short_description_en,
  description_en, city, region, status, verification_state)
select 'shop-' || slot, category_id, owner_profile_id, 'Shop', '', '', city, region, 'live', 'claimed'
from public.businesses cross join generate_series(1,3) slot where slug = 'test-shop';
do $test$
declare
  plan jsonb := jsonb_build_object('action','prepare','kind','listing_plan','mode','test','eligible',true,
    'owner_profile_id','00000000-0000-0000-0000-000000000002','plan_id','sponsored-category',
    'scope_category','dining','billing_interval','month','founding',false,'amount_cents',5900,
    'expires_at',now() + interval '30 minutes');
  reservations jsonb[];
  n integer;
begin
  for n in 1..3 loop
    reservations[n] := plan || jsonb_build_object('session_id','cs_test_slot_' || n, 'checkout_ref','slot_' || n,
      'business_slug','shop-' || n, 'business_id',(select id from public.businesses where slug = 'shop-' || n));
  end loop;
  assert pg_temp.reserve(reservations[1]) = 'created';
  assert public.apply_directory_checkout(reservations[1] || '{"action":"pending"}') = 'pending';
  assert pg_temp.reserve(reservations[2]) = 'created';
  update public.directory_checkout_receipts set expires_at = now() where session_id = 'cs_test_slot_1';
  begin
    perform pg_temp.reserve(reservations[3]);
    assert false, 'fourth sponsored listing reserved';
  exception when raise_exception then null;
  end;
  update public.directory_checkout_receipts set expires_at = now() where session_id = 'cs_test_slot_2';
  begin
    perform pg_temp.reserve(reservations[3]);
    assert false, 'unconfirmed expiration released a spot';
  exception when raise_exception then null;
  end;
  assert public.apply_directory_checkout(reservations[2] || '{"action":"cancelled"}') = 'cancelled';
  assert pg_temp.reserve(reservations[3]) = 'created';
  assert public.apply_directory_checkout(reservations[2] || '{"action":"paid","payment_intent_id":"pi_late_cap"}') = 'cancelled';
  assert public.apply_directory_checkout(reservations[1] || '{"action":"paid","payment_intent_id":"pi_pending_cap"}') = 'saved';
  assert public.apply_directory_checkout(reservations[3] || '{"action":"paid","payment_intent_id":"pi_current_cap"}') = 'saved';
  assert (select count(distinct business_id) = 3 from public.directory_listing_plans where status = 'active');
end $test$;
rollback to savepoint capacity;
reset role;
\ir ../../supabase/rollbacks/20261226001356_directory_checkout_receipts.sql
do $$ begin
  assert to_regclass('public.directory_checkout_receipts') is null;
  assert to_regprocedure('public.apply_directory_checkout(jsonb)') is null;
  assert to_regprocedure('public.record_directory_ad_event(jsonb)') is null;
  assert to_regprocedure('public.directory_contract_mode(text)') is null;
  assert (select count(*) = 8 from directory_review_archive.directory_checkout_receipts);
end $$;
\ir ../../supabase/migrations/20261226001356_directory_checkout_receipts.sql
do $$ begin
  assert (select count(*) = 8 from public.directory_checkout_receipts);
  assert (select refunded_cents = 10000 from public.directory_checkout_receipts where session_id = 'cs_test_ad');
end $$;
rollback;
