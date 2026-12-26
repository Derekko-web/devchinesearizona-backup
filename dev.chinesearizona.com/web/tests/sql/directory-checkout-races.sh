#!/usr/bin/env bash
# Synthetic only. This starts and removes its own Unix-socket-only cluster.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
unset PGHOSTADDR PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGPORT PGOPTIONS PGPASSWORD
tmp="$(mktemp -d /tmp/directory-race.XXXXXXXX)"
export PGHOST="$tmp" PGUSER=checkout_fixture PGPORT=56531 PGDATABASE=postgres PGDATA="$tmp/data"
cleanup_directory_race() {
  if [[ -f "$PGDATA/postmaster.pid" ]]; then
    pg_ctl -D "$PGDATA" -m fast -w stop > /dev/null || return
  fi
  rm -rf -- "$tmp"
}
trap cleanup_directory_race EXIT
initdb --encoding=UTF8 --locale=C --auth-host=reject --auth-local=trust -D "$PGDATA" -U "$PGUSER" > /dev/null
pg_ctl -D "$PGDATA" -o "-c listen_addresses='' -k $tmp -p $PGPORT -c unix_socket_permissions=0700" \
  -l "$tmp/server.log" -w start > /dev/null
export PGOPTIONS='-c client_min_messages=warning -c statement_timeout=10000'
directory_sql() {
  psql -X -qAt -v ON_ERROR_STOP=1 "$@"
}
directory_sql -f directory-checkout-fixture.sql -c 'commit'

# Hold the winning transaction briefly so competing calls see the same
# initial state. Every operation runs with the service role, including debit.
race_directory_rpc() {
  local statement=$1 count=$2 logfile=$3 fixed=${4:-} i pid failed=0
  local pids=()
  for ((i = 1; i <= count; i++)); do
    directory_sql -v n="$i" -v visitor="${fixed:-$i}" > "$tmp/$logfile.$i" <<SQL &
begin;
set local role service_role;
$statement;
select pg_sleep(0.04);
commit;
SQL
    pids+=("$!")
  done
  for pid in "${pids[@]}"; do wait "$pid" || failed=1; done
  [[ "$failed" == 0 ]]
  cat "$tmp/$logfile."* > "$tmp/$logfile"
}

race_directory_rpc "$(cat <<'SQL'
select public.apply_directory_checkout(jsonb_build_object(
  'action','prepare','checkout_ref','race-' || :'n','mode','test','kind','directory_ad',
  'business_id',id,'business_slug',slug,'owner_profile_id',owner_profile_id,'eligible',true,
  'amount_cents',10000,'scope_city',city,'scope_category','dining','expires_at',now() + interval '31 minutes'
)) from public.businesses where slug = 'test-shop'
SQL
)" 8 orders
[[ "$(grep -cx 'created' "$tmp/orders")" == 1 && "$(grep -cx 'busy' "$tmp/orders")" == 7 ]]

directory_sql <<'SQL'
set role service_role;
do $$ declare result text;
begin
  select public.apply_directory_checkout(to_jsonb(r) ||
    '{"action":"bind","business_slug":"test-shop","session_id":"cs_test_race"}')
    into strict result from public.directory_checkout_receipts r;
  assert result = 'created';
end $$;
SQL
race_directory_rpc "$(cat <<'SQL'
select public.apply_directory_checkout(to_jsonb(r) ||
  '{"action":"paid","eligible":true,"business_slug":"test-shop","payment_intent_id":"pi_race"}')
from public.directory_checkout_receipts r
SQL
)" 8 settlements
[[ "$(grep -cx 'saved' "$tmp/settlements")" == 1 && "$(grep -cx 'duplicate' "$tmp/settlements")" == 7 ]]

click="$(cat <<'SQL'
select public.record_directory_ad_event(jsonb_build_object(
  'mode','test','campaign_id',id,'business_id',business_id,'business_slug','test-shop',
  'owner_profile_id',owner_profile_id,'scope_city',scope_city,'scope_category',scope_category,
  'event_type','click','page_path','/business','dedupe_key',:'visitor'
)) from public.directory_ad_campaigns
SQL
)"
race_directory_rpc "$click" 8 repeat same
[[ "$(grep -cx 'billed' "$tmp/repeat")" == 1 && "$(grep -cx 'duplicate' "$tmp/repeat")" == 7 ]]
race_directory_rpc "$click" 40 different
[[ "$(grep -cx 'billed' "$tmp/different")" == 32 && "$(grep -cx 'ignored' "$tmp/different")" == 8 ]]

directory_sql <<'SQL'
set role service_role;
do $$ begin
  assert (select count(*) = 1 from public.directory_checkout_receipts);
  assert (select count(*) = 1 from public.directory_ad_campaigns);
  assert (select count(*) = 33 and sum(cost_cents) = 9900 from public.directory_ad_events);
  assert (select status = 'exhausted' and remaining_budget_cents = 100 from public.directory_ad_campaigns);
end $$;
SQL
# The preflight accepts only fully reconciled production-format history.
# These identifiers exist exclusively inside the synthetic, offline cluster.
check_history() {
  [[ "$(directory_sql -f ../../scripts/directory/check-payment-history.sql)" == "$1" ]]
}
check_history f
directory_sql -c "update directory_checkout_receipts set session_id='cs_live_fixture', mode='live'"
check_history f
directory_sql -c "update directory_ad_campaigns set stripe_checkout_session_id='cs_live_fixture'"
check_history t
directory_sql -c "update directory_ad_campaigns set remaining_budget_cents=101"
check_history f
directory_sql -c "update directory_ad_campaigns set remaining_budget_cents=0, status='cancelled'"
directory_sql -c "update directory_checkout_receipts set state='refunded', refunded_cents=amount_cents"
check_history t
directory_sql -c "update directory_ad_events set cost_cents=0"
check_history f
echo "Concurrent reservation, settlement, duplicate and distinct click and transfer checks passed."
