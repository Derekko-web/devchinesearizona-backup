"""One-way copy from an approved read-only source to a fresh local restore.

Credentials come only from the operator's libpq service configuration. No
dump files, usernames, connection strings, or row contents are printed.
Test with synthetic data first. See docs/local-directory.md.
"""
import argparse
import sys
from pathlib import Path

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
    rows = connection.execute("""
        select column_name, is_generated, is_nullable, is_identity, udt_schema, udt_name,
               character_maximum_length, numeric_precision, numeric_scale, datetime_precision
        from information_schema.columns where table_schema = %s and table_name = %s order by ordinal_position
    """, table.split("."))
    return {name: tuple(shape) for name, *shape in rows}


def count(connection, table):
    return scalar(connection, sql.SQL("select count(*) from {}").format(identifier(table)))


def verify_staff(db):
    # Ordinary owners can be promoted by approved claims. Elevated roles must
    # agree with the signed Auth metadata. A public profile is created lazily.
    if scalar(db, """
        with roles as (
          select u.id as user_id, a.id as auth_id, p.id as profile_id, a.role as auth_role, p.role as app_role,
            u.raw_app_meta_data->>'role' as signed_role
          from auth.users u full join public.auth_profiles a on a.id=u.id
          full join public.profiles p on p.auth_user_id=u.id
        )
        select exists (
          select from roles
          where (user_id is null) <> (auth_id is null) or (
            (signed_role in ('admin','moderator','editor') or auth_role in ('admin','moderator','editor')
             or app_role in ('admin','moderator','editor'))
            and (user_id is null or signed_role is distinct from auth_role
              or (profile_id is not null and signed_role is distinct from app_role))
          )
        )
    """):
        raise StopCopy("Resolve staff role or missing identity records before migration.")


def verify_no_archives(db):
    # The local rollback scripts move the three optional tables rather than
    # dropping them. pg_catalog also sees tables outside the reader's grants.
    if scalar(db, """
        select exists (
          select from pg_catalog.pg_class c
          join pg_catalog.pg_namespace n on n.oid = c.relnamespace
          where n.nspname in ('directory_review_archive', 'directory_metric_archive')
            and c.relkind in ('r', 'p')
        )
    """):
        raise StopCopy("Reconcile archived review, counter or payment history before migration.")


def verify_access(db, google_login_reviewed, confirmation_delivery_reviewed=False):
    # An Auth profile alone doesn't establish a usable sign-in method. A
    # missing password is normal for Google accounts. It must not strand them
    # on a target with only email/password sign-in.
    # Existing one-time links are intentionally discarded. An unconfirmed
    # password account still needs a tested way to request a replacement.
    password_missing, needs_google, needs_confirmation = db.execute("""
        with methods as (
          select u.id, u.email_confirmed_at is not null as confirmed,
            bool_or(i.provider='email') is true and nullif(u.encrypted_password,'') is not null as password_login,
            bool_or(i.provider='google') is true as google_login
          from auth.users u left join auth.identities i on i.user_id=u.id
          group by u.id
        )
        select exists(select from methods where not password_login and not google_login),
               exists(select from methods where not password_login and google_login),
               exists(select from methods where password_login and not confirmed)
    """).fetchone()
    if password_missing:
        raise StopCopy("Resolve accounts without a supported login before migration.")
    if needs_google and not google_login_reviewed:
        raise StopCopy("Verify Google login on the isolated target before migrating dependent accounts.")
    if scalar(db, """
        select exists (
          select from public.businesses b
          left join public.profiles p on p.id=b.owner_profile_id
          left join auth.users u on u.id=p.auth_user_id
          where (b.verification_state='claimed' and b.owner_profile_id is null)
            or (b.owner_profile_id is not null and (
              b.verification_state not in ('editor_verified','claimed')
              or u.id is null or u.email_confirmed_at is null or u.deleted_at is not null or u.banned_until > now()
              or not exists (
                select from public.business_claims c where c.status='approved'
                  and c.business_id=b.id and c.profile_id=b.owner_profile_id
              )
            ))
        ) or exists (
          select from public.business_claims c
          left join public.businesses b on b.id=c.business_id
          where c.status='approved' and (
            b.id is null or c.profile_id is null or c.profile_id is distinct from b.owner_profile_id
            or (c.business_slug is not null and c.business_slug is distinct from b.slug)
          )
        )
    """):
        raise StopCopy("Reconcile ownership and approved claims with active, confirmed owners first.")
    if needs_confirmation and not confirmation_delivery_reviewed:
        raise StopCopy("Verify confirmation delivery and resend on the isolated target before "
                       "using --confirmation-delivery-reviewed for unconfirmed accounts.")


def verify_charges(db, has_receipts):
    if has_receipts:
        check = Path(__file__).with_name("check-payment-history.sql").read_text(encoding="utf-8")
        if scalar(db, check) is True:
            return
    elif not scalar(db, """
        select exists (select from public.directory_listing_plans)
            or exists (select from public.directory_ad_campaigns)
            or exists (select from public.directory_ad_events)
    """):
        return
    raise StopCopy("Reconcile missing, test, unsettled or inconsistent payment and ad records separately.")


def verify_external_data(source):
    # Do not silently strand data from another application sharing auth.users.
    for (name,) in source.execute("""
        select c.relname from pg_class c
        where c.relnamespace='public'::regnamespace and c.relkind in ('r','p')
          and starts_with(c.relname, 'shop_')
    """).fetchall():
        if scalar(source, sql.SQL("select exists (select from {})").format(sql.Identifier("public", name))):
            raise StopCopy("A separate shop migration is required.")
    if scalar(source, """
        select exists (
          select from (
            select hero_image, gallery from public.businesses
            union all select hero_image, gallery from public.business_claims
          ) media where concat_ws(' ', hero_image, array_to_string(gallery,' ')) ~*
            '(supabase[.](co|in)/storage/|/media/business/|/storage/v1/object/)'
        )
    """):
        raise StopCopy("Resolve storage references and media first.")


def validate(source, target, *, google_login_reviewed=False, confirmation_delivery_reviewed=False):
    verify_no_archives(source)
    verify_no_archives(target)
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
        fields = [name for name, shape in source_cols.items() if shape[0] == "NEVER"]
        plan.append((table, fields, count(source, table)))
    verify_staff(source)
    verify_access(source, google_login_reviewed, confirmation_delivery_reviewed)
    verify_external_data(source)
    verify_charges(source, any(table == "public.directory_checkout_receipts" for table, _, _ in plan))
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
    # These defaults exist only inside the new transaction. Replace them with
    # the original records via INSERT so an UPDATE trigger cannot rewrite dates.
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
        target.execute("""delete from public.auth_profiles a using incoming_profiles i
            where a.id=i.id""")
        target.execute("insert into public.auth_profiles select * from incoming_profiles")


def run(apply=False, *, google_login_reviewed=False, confirmation_delivery_reviewed=False):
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
        if not scalar(target, "select inet_server_addr() is null"):
            raise StopCopy("Target must use a local Unix socket.")
        for table in TABLES:
            if not scalar(target, "select to_regclass(%s) is not null", table):
                raise StopCopy("Initialize missing local table " + table)
        target.execute(sql.SQL("lock {} in access exclusive mode").format(
            sql.SQL(", ").join(map(identifier, TABLES))))
        plan = validate(source, target, google_login_reviewed=google_login_reviewed,
                        confirmation_delivery_reviewed=confirmation_delivery_reviewed)
        print("Validated table count:", len(plan))
        if not apply:
            print("Preflight complete. No data copied.")
            return
        for table, fields, expected in plan:
            copy_table(source, target, table, fields)
            if count(target, table) != expected:
                raise StopCopy("Count mismatch for " + table)
        verify_staff(target)
        verify_access(target, google_login_reviewed, confirmation_delivery_reviewed)
        verify_charges(target, True)
        target.execute("set constraints all immediate")
    print("Committed the verified local copy. Keep both applications stopped until release checks pass.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--copy-to-empty-local", action="store_true",
                        help="After a verified source write freeze, copy data in one target transaction.")
    parser.add_argument("--google-login-reviewed", action="store_true",
                        help="Acknowledge a successful isolated Google login and callback test.")
    parser.add_argument("--confirmation-delivery-reviewed", action="store_true",
                        help="Acknowledge a successful isolated email confirmation and resend test.")
    args = parser.parse_args()
    try:
        run(args.copy_to_empty_local, google_login_reviewed=args.google_login_reviewed,
            confirmation_delivery_reviewed=args.confirmation_delivery_reviewed)
    except StopCopy as exc:
        sys.exit("Copy stopped. " + str(exc))
    except Exception as exc:
        # Database exceptions can include complete private rows or credentials.
        sys.exit("Copy failed. Inspect private operator logs. Error class: " + type(exc).__name__)
