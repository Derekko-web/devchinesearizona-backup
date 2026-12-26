\ir directory-review-fixture.sql
\ir ../../supabase/migrations/20260419_setup_directory_ads.sql
\ir ../../supabase/migrations/20261126_setup_listing_plans.sql
grant select, insert, update on public.directory_ad_campaigns, public.directory_listing_plans to service_role;
update public.businesses set owner_profile_id = '00000000-0000-0000-0000-000000000002', verification_state = 'claimed';
\ir ../../supabase/migrations/20261226001356_directory_checkout_receipts.sql
set local role service_role;

do $test$
declare
  base jsonb := jsonb_build_object('action','reserve','kind','listing_plan','mode','test','eligible',true,
    'business_id','30000000-0000-0000-0000-000000000001','business_slug','test-shop',
    'owner_profile_id','00000000-0000-0000-0000-000000000002',
    'expires_at',now() + interval '30 minutes');
  plan jsonb := base || '{"plan_id":"sponsored-category","scope_category":"dining","billing_interval":"month","founding":true,"amount_cents":2950}'::jsonb;
  first_plan jsonb := plan || '{"session_id":"cs_month","checkout_ref":"first"}';
  settled jsonb := first_plan || '{"action":"paid","payment_intent_id":"pi_month"}';
  second_plan jsonb := plan || '{"session_id":"cs_year","checkout_ref":"second","billing_interval":"year","amount_cents":29500}';
  ad jsonb := base || '{"kind":"directory_ad","scope_city":"Phoenix","scope_category":"dining","amount_cents":10000}'::jsonb;
  original jsonb := ad || '{"session_id":"cs_ad","checkout_ref":"ad"}';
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
  assert public.apply_directory_checkout('{"action":"ready"}') = 'ready';
  assert public.apply_directory_checkout(settled) = 'ignored', 'unsolicited checkout';
  assert public.apply_directory_checkout(first_plan) = 'created';
  assert public.apply_directory_checkout(settled || '{"action":"pending"}') = 'pending';
  begin
    perform public.apply_directory_checkout(second_plan);
    assert false, 'second payment requested before delayed settlement';
  exception when raise_exception then null;
  end;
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

  assert public.apply_directory_checkout(second_plan) = 'created';
  begin
    -- Even a failure after writing a plan must roll that plan back atomically.
    perform public.apply_directory_checkout(second_plan || '{"action":"paid","payment_intent_id":"pi_month"}');
    assert false, 'two sessions used the same intent';
  exception when unique_violation then null;
  end;
  assert (select count(*) = 1 from public.directory_listing_plans);
  assert (select state = 'created' from public.directory_checkout_receipts where session_id = 'cs_year');
  assert public.apply_directory_checkout(second_plan || '{"action":"paid","payment_intent_id":"pi_year"}') = 'saved';
  assert (select starts_at = first_end and ends_at = first_end + interval '1 year' from public.directory_listing_plans
    where stripe_checkout_session_id = 'cs_year');

  assert public.apply_directory_checkout(settled || '{"action":"refund","refunded_cents":100}') = 'partial_refund';
  assert (select status = 'active' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_month');
  assert public.apply_directory_checkout(settled || '{"action":"refund","refunded_cents":2950}') = 'refunded';
  assert public.apply_directory_checkout(settled) = 'refunded';
  assert (select status = 'cancelled' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_month');
  assert (select status = 'active' from public.directory_listing_plans where stripe_checkout_session_id = 'cs_year');

  receipt := plan || '{"session_id":"cs_late","checkout_ref":"late"}';
  assert public.apply_directory_checkout(receipt) = 'created';
  update public.businesses set owner_profile_id = null;
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_late"}') = 'review';
  assert (select count(*) = 2 from public.directory_listing_plans);
  update public.businesses set owner_profile_id = '00000000-0000-0000-0000-000000000002';
  begin
    perform public.apply_directory_checkout(original || '{"eligible":false}');
    assert false, 'editorial hold bypassed';
  exception when raise_exception then null;
  end;
  assert public.apply_directory_checkout(original) = 'created';
  assert public.apply_directory_checkout(original || '{"action":"pending"}') = 'pending';
  assert not exists (select from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(original || '{"action":"paid","payment_intent_id":"pi_ad"}') = 'saved';
  select id into campaign from public.directory_ad_campaigns;
  assert (select status = 'active' and remaining_budget_cents = 10000 and ends_at = now() + interval '30 days'
    from public.directory_ad_campaigns);
  update public.directory_ad_campaigns set status = 'paused', remaining_budget_cents = 9400;
  topup := ad || jsonb_build_object('session_id','cs_top','checkout_ref','top','campaign_id',campaign);
  assert public.apply_directory_checkout(topup) = 'created';
  assert public.apply_directory_checkout(topup || '{"action":"paid","payment_intent_id":"pi_top"}') = 'saved';
  assert public.apply_directory_checkout(original || '{"action":"paid","payment_intent_id":"pi_ad"}') = 'duplicate';
  assert public.apply_directory_checkout(topup || '{"action":"paid","payment_intent_id":"pi_top"}') = 'duplicate';
  assert (select status = 'paused' and budget_cents = 20000 and remaining_budget_cents = 19400 from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":2500}') = 'partial_refund';
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":100}') = 'duplicate';
  assert (select status = 'paused' and remaining_budget_cents = 16900 from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(original || '{"action":"refund","payment_intent_id":"pi_ad","refunded_cents":10000}') = 'refunded';
  assert (select status = 'paused' and remaining_budget_cents = 9400 from public.directory_ad_campaigns);
  assert public.apply_directory_checkout(topup || '{"action":"refund","payment_intent_id":"pi_top","refunded_cents":10000}') = 'refunded';
  assert (select status = 'cancelled' and remaining_budget_cents = 0 from public.directory_ad_campaigns);

  begin
    perform public.apply_directory_checkout(topup || '{"session_id":"cs_closed","checkout_ref":"closed"}');
    assert false, 'closed campaign reactivated';
  exception when raise_exception then null;
  end;
  receipt := ad || '{"session_id":"cs_refund","checkout_ref":"refund"}';
  assert public.apply_directory_checkout(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"refund","payment_intent_id":"pi_early","refunded_cents":10000}') = 'refunded';
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_early"}') = 'refunded';
  receipt := ad || '{"session_id":"cs_failed","checkout_ref":"fail"}';
  assert public.apply_directory_checkout(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"failed"}') = 'failed';
  assert public.apply_directory_checkout(receipt || '{"action":"pending"}') = 'failed';
  receipt := ad || '{"session_id":"cs_expired","checkout_ref":"expired"}';
  assert public.apply_directory_checkout(receipt) = 'created';
  assert public.apply_directory_checkout(receipt || '{"action":"cancelled"}') = 'cancelled';
  assert public.apply_directory_checkout(receipt || '{"action":"paid","payment_intent_id":"pi_expired"}') = 'cancelled';
  assert (select count(*) = 1 from public.directory_ad_campaigns);
  assert (select not featured and not sponsored and not verified and rating = 0 from public.businesses);
end;
$test$;
-- One existing paid term, one pending transfer and one active checkout
-- exhaust the three spots. Releasing a spot must preserve the other holds.
savepoint capacity;
insert into public.businesses (slug, category_id, owner_profile_id, name_en, short_description_en,
  description_en, city, region, status, verification_state)
select 'shop-' || slot, category_id, owner_profile_id, 'Shop', '', '', city, region, 'live', 'claimed'
from public.businesses cross join generate_series(1,3) slot where slug = 'test-shop';
do $test$
declare
  plan jsonb := jsonb_build_object('action','reserve','kind','listing_plan','mode','test','eligible',true,
    'owner_profile_id','00000000-0000-0000-0000-000000000002','plan_id','sponsored-category',
    'scope_category','dining','billing_interval','month','founding',false,'amount_cents',5900,
    'expires_at',now() + interval '30 minutes');
  reservations jsonb[];
  n integer;
begin
  for n in 1..3 loop
    reservations[n] := plan || jsonb_build_object('session_id','cs_slot_' || n, 'checkout_ref','slot_' || n,
      'business_slug','shop-' || n, 'business_id',(select id from public.businesses where slug = 'shop-' || n));
  end loop;
  assert public.apply_directory_checkout(reservations[1]) = 'created';
  assert public.apply_directory_checkout(reservations[1] || '{"action":"pending"}') = 'pending';
  assert public.apply_directory_checkout(reservations[2]) = 'created';
  update public.directory_checkout_receipts set expires_at = now() where session_id = 'cs_slot_1';
  begin
    perform public.apply_directory_checkout(reservations[3]);
    assert false, 'fourth sponsored listing reserved';
  exception when raise_exception then null;
  end;
  update public.directory_checkout_receipts set expires_at = now() where session_id = 'cs_slot_2';
  assert public.apply_directory_checkout(reservations[3]) = 'created';
  assert public.apply_directory_checkout(reservations[2] || '{"action":"paid","payment_intent_id":"pi_late_cap"}') = 'review';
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
  assert (select count(*) = 8 from directory_review_archive.directory_checkout_receipts);
end $$;
\ir ../../supabase/migrations/20261226001356_directory_checkout_receipts.sql
do $$ begin
  assert (select count(*) = 8 from public.directory_checkout_receipts);
  assert (select refunded_cents = 10000 from public.directory_checkout_receipts where session_id = 'cs_ad');
end $$;
rollback;
