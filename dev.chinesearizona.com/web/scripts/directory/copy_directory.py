"""One-way copy from an approved read-only source to a fresh local restore.

Credentials come only from the operator's libpq service configuration. No
dump files, usernames, connection strings, or row contents are printed.
Test with synthetic data first. See docs/local-directory.md.
"""
import argparse
import sys

import psycopg
from psycopg import sql


# Foreign keys stay active. Keep both identity and application UUIDs. Leave
# sessions, unrelated apps, object bodies and short-lived login state behind.
TABLES = (
    "auth.users", "auth.identities", "public.auth_profiles", "public.profiles",
    "public.business_categories", "public.businesses", "public.business_claims",
    "public.business_edit_log", "public.business_corrections", "public.reports",
    "public.advertise_inquiries", "public.business_inquiries", "public.business_contact_clicks",
    "public.directory_listing_plans", "public.directory_ad_campaigns", "public.directory_ad_events",
    "public.directory_checkout_receipts", "public.directory_metric_daily",
    "public.newsletter_subscribers", "public.discover_video_candidates", "public.discover_articles",
    "public.radar_job_controls", "public.radar_source_controls", "public.radar_runs",
    "public.radar_candidates", "public.radar_articles",
)
NEW_TABLES = {"public.business_corrections", "public.directory_checkout_receipts", "public.directory_metric_daily"}
# Users request new links after the move. Password hashes and confirmation
# timestamps remain in the database stream and are never logged.
RESET_LINK_FIELDS = {
    "confirmation_token", "recovery_token", "reauthentication_token",
    "email_change_token_current", "email_change_token_new", "phone_change_token",
    "email_change", "phone_change",
}


class StopCopy(Exception):
    pass


def identifier(name):
    return sql.Identifier(*name.split("."))


def scalar(connection, statement, *params):
    return connection.execute(statement, params or None).fetchone()[0]


def columns(connection, table):
    return dict(connection.execute("""
        select column_name, is_generated from information_schema.columns
        where table_schema = %s and table_name = %s order by ordinal_position
    """, table.split(".")))


def count(connection, table):
    return scalar(connection, sql.SQL("select count(*) from {}").format(identifier(table)))


def validate(source, target):
    if not scalar(target, "select inet_server_addr() is null"):
        raise StopCopy("Target must use a local Unix socket.")
    if not scalar(target, """select exists (select from pg_roles
        where rolname = 'directory_api' and not rolsuper and not rolbypassrls)
        and to_regprocedure('public.review_directory_claim(uuid,uuid,uuid,text,text,jsonb)') is not null
        and not has_schema_privilege('service_role','auth','usage')"""):
        raise StopCopy("Initialize a dedicated local target first.")
    if scalar(target, "select pg_is_in_recovery() or current_setting('transaction_read_only') = 'on'"):
        raise StopCopy("The local target is read-only.")
    if scalar(source, """select exists (select from auth.users where is_sso_user
        or is_anonymous or email is null or phone is not null and phone <> ''
        or coalesce(email_change,'') <> '' or coalesce(phone_change,'') <> '')
        or exists (select from auth.identities where provider not in ('email','google'))"""):
        raise StopCopy("Unsupported identity provider, phone account or pending identity change.")
    for table in ("auth.mfa_factors", "auth.webauthn_credentials", "auth.sso_providers",
                  "auth.oauth_clients", "storage.objects"):
        if scalar(source, "select to_regclass(%s) is not null", table) and count(source, table):
            raise StopCopy("Separate migration needed for " + table)
    for table in ("auth.sessions", "auth.refresh_tokens", "auth.one_time_tokens"):
        if count(target, table):
            raise StopCopy("Target contains existing sessions.")
    plan = []
    for table in TABLES:
        target_cols = columns(target, table)
        source_cols = columns(source, table)
        if not target_cols or count(target, table):
            raise StopCopy("Missing or nonempty local table " + table)
        if table in NEW_TABLES and not source_cols:
            if scalar(source, "select to_regclass(%s) is not null", table):
                raise StopCopy("Cannot read " + table)
            continue
        if not source_cols or source_cols != target_cols:
            raise StopCopy("Review source and target schemas for " + table)
        fields = [name for name, generated in source_cols.items() if generated == "NEVER"]
        plan.append((table, fields, count(source, table)))
    if not any(table == "public.directory_checkout_receipts" for table, _, _ in plan) and scalar(source, """
        select exists (select from public.directory_listing_plans where stripe_checkout_session_id is not null)
            or exists (select from public.directory_ad_campaigns where stripe_checkout_session_id is not null)
    """):
        raise StopCopy("Review and reconcile legacy paid terms before moving the directory.")
    if not any(table == "public.businesses" and n for table, _, n in plan):
        raise StopCopy("Source directory is empty.")
    return plan


def copy_table(source, target, table, fields):
    original = identifier(table)
    names = sql.SQL(",").join(map(sql.Identifier, fields))
    select = sql.SQL(",").join(
        sql.SQL("''") if table == "auth.users" and name in RESET_LINK_FIELDS
        else sql.Identifier(name) for name in fields
    )
    # Inserting users creates profiles through the application's normal trigger.
    # Merge the saved preferences without deactivating constraints or triggers.
    incoming = original
    if table == "public.auth_profiles":
        target.execute("create temporary table incoming_profiles (like public.auth_profiles) on commit drop")
        incoming = sql.Identifier("incoming_profiles")
    read = sql.SQL("copy (select {} from {}) to stdout").format(select, original)
    write = sql.SQL("copy {} ({}) from stdin").format(incoming, names)
    with source.cursor().copy(read) as reader, target.cursor().copy(write) as writer:
        for block in reader:
            writer.write(block)
    if table == "public.auth_profiles":
        target.execute("""insert into public.auth_profiles select * from incoming_profiles
            on conflict (id) do update set full_name=excluded.full_name, avatar_url=excluded.avatar_url,
            role=excluded.role, created_at=excluded.created_at""")


def run(apply=False):
    # verify-full checks remote source certificates; Unix sockets are local.
    with psycopg.connect(service="directory_source", sslmode="verify-full", connect_timeout=10,
                         options="-c default_transaction_read_only=on") as source, \
            psycopg.connect(service="directory_target", connect_timeout=10) as target:
        source.execute("set transaction isolation level repeatable read, read only")
        source.execute("set local statement_timeout = '120s'")
        target.execute("set local lock_timeout = '5s'")
        target.execute("set local statement_timeout = '120s'")
        # Cause an error if a policy would silently omit rows from the export.
        source.execute("set local row_security = off")
        target.execute("lock auth.users, public.businesses, public.business_categories in access exclusive mode")
        plan = validate(source, target)
        print("Validated table count:", len(plan))
        if not apply:
            print("Preflight complete. No data copied.")
            return
        for table, fields, expected in plan:
            copy_table(source, target, table, fields)
            if count(target, table) != expected:
                raise StopCopy("Count mismatch for " + table)
        if scalar(target, """select exists (
            select from public.profiles p left join auth.users u on u.id=p.auth_user_id
            where p.role in ('admin','moderator','editor')
            and (u.raw_app_meta_data->>'role') is distinct from p.role)"""):
            raise StopCopy("Resolve staff role mismatch before migration.")
        target.execute("set constraints all immediate")
    print("Committed the verified local copy. Keep both applications stopped until release checks pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--copy-to-empty-local", action="store_true",
                        help="After a verified source write freeze, copy data in one target transaction.")
    try:
        run(parser.parse_args().copy_to_empty_local)
    except StopCopy as exc:
        sys.exit("Copy stopped. " + str(exc))
    except Exception as exc:
        # Database exceptions can include complete private rows or credentials.
        sys.exit("Copy failed. Inspect private operator logs. Error class: " + type(exc).__name__)
