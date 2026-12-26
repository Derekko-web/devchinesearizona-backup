#!/usr/bin/env bash
# Self-contained, disposable PostgreSQL 17 rehearsal. No TCP listener or real data.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
unset PGHOSTADDR PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGPORT PGOPTIONS PGPASSWORD
tmp="$(mktemp -d /tmp/directory-test.XXXXXXXX)"
export PGHOST="$tmp" PGUSER=postgres PGPORT=55483 PGDATABASE=postgres PGDATA="$tmp/data"
cleanup() {
  if [[ -f "$PGDATA/postmaster.pid" ]]; then
    pg_ctl -D "$PGDATA" -m fast -w stop > /dev/null || return
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
initdb --encoding=UTF8 --locale=C --auth-host=reject --auth-local=trust -D "$PGDATA" -U postgres > /dev/null
pg_ctl -D "$PGDATA" -o "-c listen_addresses='' -k $tmp -p $PGPORT -c unix_socket_permissions=0700" \
  -l "$tmp/server.log" -w start > /dev/null
export PGOPTIONS='-c client_min_messages=warning'
psql_cmd() {
  psql -X -qAt -v ON_ERROR_STOP=1 "$@"
}
dir=scripts/directory
for suite in directory-corrections claim-review directory-checkout directory-metrics; do
  psql_cmd -f "tests/sql/$suite.sql" > "$tmp/$suite.log"
  [[ "$(psql_cmd -c "select count(*) from pg_tables where schemaname = 'public'")" == 0 ]]
done
psql_cmd -f "$dir/init-roles.sql"
if psql_cmd -f "$dir/init-roles.sql" 2>/dev/null; then exit 1; fi
# The auth service has separate migration tests. Model the trigger contract here.
psql_cmd <<'SQL'
create table auth.users (
  id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb,
  is_sso_user boolean default false, is_anonymous boolean default false, email_change text,
  phone_change text, phone text, confirmation_token text, recovery_token text,
  email_confirmed_at timestamptz, deleted_at timestamptz, banned_until timestamptz, encrypted_password text
);
create table auth.identities (user_id uuid references auth.users(id), provider text);
create table auth.sessions (id uuid);
create table auth.refresh_tokens (id uuid);
create table auth.one_time_tokens (id uuid);
create function auth.uid() returns uuid language sql stable as 'select null::uuid';
SQL
if [[ ${1:-} == --copy ]]; then
  createdb -T postgres empty_copy
  psql_cmd -d empty_copy -v copy_target=1 -f "$dir/setup-schema.sql"
fi
psql_cmd -f "$dir/setup-schema.sql"
if psql_cmd -f "$dir/setup-schema.sql" 2>/dev/null; then exit 1; fi
psql_cmd -f tests/sql/verified-owner-role.sql > "$tmp/verified-owner-role.log"
export_data() {
  python3 - "$1" <<'PY'
import datetime, json, sys
now = datetime.datetime.now(datetime.timezone.utc)
row = dict(name_en="Rehearsal listing", slug="rehearsal", category_slug="education", status="live",
           verification_state="editor_verified", address="Local fixture", city="Mesa", last_updated=now.isoformat())
arg = sys.argv[1]
if arg == "old":
    now -= datetime.timedelta(days=31)
elif arg == "private":
    row["editor_notes"] = "unapproved"
elif arg == "nested":
    row["services_json"] = [{"en": "Test", "private": "personal"}]
elif arg == "held":
    row["slug"] = "81-hong-kong-cafe-tucson"
elif arg == "redirect":
    row["website"] = "https://a:b@invalid.example/"
elif arg == "email":
    row["description_en"] = "private@directory.example"
elif arg == "claimed":
    row["verification_state"] = "claimed"
elif arg == "closed":
    row["status"] = "suppressed"
print(json.dumps({"generatedAt": now.isoformat(), "version": 1, "listings": [row]}))
PY
}
for invalid in old private nested held redirect email claimed closed; do
  if export_data "$invalid" | psql_cmd -f "$dir/intake.sql" 2>/dev/null; then
    echo "Unexpectedly accepted $invalid" >&2
    exit 1
  fi
done
export_data eligible > "$tmp/eligible.json"
psql_cmd -f "$dir/intake.sql" < "$tmp/eligible.json"
if psql_cmd -f "$dir/intake.sql" < "$tmp/eligible.json" 2>/dev/null; then exit 1; fi
[[ "$(psql_cmd -c 'select count(*) from businesses')" == 1 ]]
[[ "$(psql_cmd -c 'set role service_role; select directory_write_ready()')" == t ]]
[[ "$(psql_cmd -c 'begin read only; set role service_role; select directory_write_ready(); rollback')" == f ]]
psql_cmd <<'SQL'
begin;
set local role service_role;
do $$
begin
  assert public.apply_directory_checkout('{"action":"ready"}') = 'ready_v2';
  assert public.directory_contract_mode('cs_test_rehearsal') = 'test';
  assert not has_table_privilege('public.directory_ad_events','update');
  perform public.record_directory_metric('search_hits','zh','directory','partner','newcomers');
  perform public.record_directory_metric('search_hits','zh','directory','partner','newcomers');
  assert (public.directory_metric_report()->0->>'total')::integer = 2;
end $$;
rollback;
SQL
if psql_cmd -c 'set role service_role; select count(*) from auth.users' 2>/dev/null; then exit 1; fi
if psql_cmd -c 'set role anon; select count(*) from public.businesses' 2>/dev/null; then exit 1; fi
if psql_cmd -c 'set role service_role; delete from public.businesses' 2>/dev/null; then exit 1; fi
[[ "$(psql_cmd -f "$dir/check-payment-history.sql")" == t ]]
if psql_cmd -c 'set role service_role; update public.directory_ad_events set cost_cents=0' 2>/dev/null; then exit 1; fi
psql_cmd -f "$dir/export-public.sql" | python3 -c 'import json,sys; assert len(json.load(sys.stdin)["listings"]) == 1'
pg_dump --format=custom --file="$tmp/test.dump" postgres
createdb -T template0 recovery_test
pg_restore --exit-on-error --single-transaction --dbname=recovery_test "$tmp/test.dump"
[[ "$(psql_cmd -d recovery_test -c 'select count(*) from businesses')" == 1 ]]
[[ "$(psql_cmd -d recovery_test -c 'set role service_role; select directory_write_ready()')" == t ]]
if [[ ${1:-} == --copy ]]; then
  export PGSERVICEFILE="$tmp/pg_service.conf"
  printf '[directory_source]\ndbname=postgres\n[directory_target]\ndbname=empty_copy\n' > "$PGSERVICEFILE"
  python3 -B tests/sql/directory-copy.py
fi
echo "Local PostgreSQL schema, intake, permissions and restore passed."
