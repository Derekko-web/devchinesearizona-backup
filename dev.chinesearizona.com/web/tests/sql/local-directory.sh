#!/usr/bin/env bash
# Self-contained, disposable PostgreSQL 17 rehearsal. No TCP listener or real data.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
unset PGHOSTADDR PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGPORT PGOPTIONS PGPASSWORD
tmp="$(mktemp -d /tmp/directory-test.XXXXXXXX)"
export PGHOST="$tmp" PGUSER=postgres PGPORT=55483 PGDATABASE=postgres PGDATA="$tmp/data"
cleanup() {
  if [[ -f "$tmp/replacement/data/postmaster.pid" ]]; then
    pg_ctl -D "$tmp/replacement/data" -m fast -w stop > /dev/null || return
  fi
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

# The first restore above uses the source cluster's existing roles. Rebuild them
# independently here, after the synthetic transfer has populated empty_copy.
restore_private_fixture() (
  local fresh="$tmp/replacement"
  local archive="$tmp/after-copy.dump"
  pg_dump --format=custom --file="$archive" empty_copy
  mkdir -m 700 "$fresh"
  unset PGSERVICEFILE
  export PGHOST="$fresh" PGDATA="$fresh/data" PGDATABASE=postgres
  initdb --encoding=UTF8 --locale=C --auth-host=reject --auth-local=trust \
    -D "$PGDATA" -U postgres > /dev/null
  pg_ctl -D "$PGDATA" -o "-c listen_addresses='' -k $fresh -p $PGPORT -c unix_socket_permissions=0700" \
    -l "$fresh/server.log" -w start > /dev/null
  [[ "$(psql_cmd -c 'show data_directory')" == "$(cd "$PGDATA" && pwd -P)" ||
     "$(psql_cmd -c 'show data_directory')" == "$PGDATA" ]]
  createdb -T template0 cold_copy
  # Without the service roles a restore must fail atomically, even after
  # pg_restore starts creating objects. Never drop owner or ACL restoration.
  if pg_restore --exit-on-error --single-transaction --dbname=cold_copy "$archive" \
      > "$fresh/missing-roles.log" 2>&1; then
    echo "Restore unexpectedly succeeded without service roles." >&2
    exit 1
  fi
  [[ "$(psql_cmd -d cold_copy -c "select to_regnamespace('auth') is null
    and not exists(select from pg_tables where schemaname='public')")" == t ]]
  # init-roles also creates a schema. Run it in the maintenance database so
  # the application database remains empty for the archive's schema section.
  psql_cmd -d postgres -f "$dir/init-roles.sql"
  pg_restore --exit-on-error --single-transaction --dbname=cold_copy "$archive"
  export PGDATABASE=cold_copy
  psql_cmd -f tests/sql/clean-restore.sql
  [[ "$(psql_cmd -U directory_api -c 'set role service_role; select public.directory_write_ready()')" == t ]]
  if psql_cmd -U directory_api -c 'select count(*) from public.businesses' 2>/dev/null; then exit 1; fi
  if psql_cmd -U directory_api -c 'set role service_role; select count(*) from auth.users' 2>/dev/null; then exit 1; fi
  if psql_cmd -U directory_api -c 'set role service_role; delete from public.businesses where false' 2>/dev/null; then exit 1; fi
  [[ "$(psql_cmd -U supabase_auth_admin -c 'show search_path')" == auth ]]
  echo "Fresh cluster restore, account continuity, service role boundaries and atomic refusal passed."
)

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
  reauthentication_token text, email_change_token_current text, email_change_token_new text,
  phone_change_token text,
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
psql_cmd -f "$dir/export-public.sql" | python3 -c '
import json, sys
row, = json.load(sys.stdin)["listings"]
assert row["slug"] == "rehearsal" and row["verification_state"] == "editor_verified"
'
pg_dump --format=custom --file="$tmp/test.dump" postgres
createdb -T template0 recovery_test
pg_restore --exit-on-error --single-transaction --dbname=recovery_test "$tmp/test.dump"
[[ "$(psql_cmd -d recovery_test -c 'select count(*) from businesses')" == 1 ]]
[[ "$(psql_cmd -d recovery_test -c 'set role service_role; select directory_write_ready()')" == t ]]
if [[ ${1:-} == --copy ]]; then
  export PGSERVICEFILE="$tmp/pg_service.conf"
  printf '[directory_source]\ndbname=postgres\n[directory_target]\ndbname=empty_copy\n' > "$PGSERVICEFILE"
  python3 -B tests/sql/directory-copy.py
  restore_private_fixture
fi
echo "Local PostgreSQL schema, intake, permissions and restore passed."
