"""Synthetic source and destination, provisioned only by local-directory.sh."""
import json
import os
from pathlib import Path
import subprocess
import sys

import psycopg

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/directory"))
import copy_directory as transfer  # noqa: E402


def expect_stop(action, message):
    try:
        action()
    except transfer.StopCopy as stop:
        if message not in str(stop):
            raise
    else:
        raise AssertionError("Expected preflight rejection for " + message)


def check_invalid(source, target, db, mutation, expected):
    with db.transaction(force_rollback=True):
        db.execute(mutation)
        expect_stop(lambda: transfer.validate(source, target), expected)


def check_confirmation(src, dest):
    # Exercise the actual command line on a fictional, unconfirmed member.
    src.execute("""
        insert into auth.users (id,email,encrypted_password,confirmation_token)
          values (gen_random_uuid(),'pending@directory.example','test-only-marker','unused');
        insert into auth.identities select id,'email' from auth.users where email='pending@directory.example';
    """)
    cli = [sys.executable, "-B", transfer.__file__]
    blocked = subprocess.run(cli + ["--copy-to-empty-local", "--google-login-reviewed"], capture_output=True)
    assert blocked.returncode and b"--confirmation-delivery-reviewed" in blocked.stderr
    assert b"@directory.example" not in blocked.stdout + blocked.stderr
    reviewed = subprocess.run(cli + ["--confirmation-delivery-reviewed"], capture_output=True, check=True)
    assert b"Preflight complete" in reviewed.stdout and transfer.count(dest, "auth.users") == 0
    src.execute("""
        delete from auth.identities where user_id=(select id from auth.users where email='pending@directory.example');
        delete from auth.users where email='pending@directory.example';
    """)

    with src.transaction(force_rollback=True), dest.transaction(force_rollback=True):
        src.execute("""
          update auth.users set email_confirmed_at=null, reauthentication_token='unused',
            email_change_token_current='unused', email_change_token_new='unused', phone_change_token='unused'
            where email='staff@directory.example';
        """)
        expect_stop(lambda: transfer.validate(src, dest), "confirmation delivery")
        expect_stop(lambda: transfer.validate(src, dest, google_login_reviewed=True), "confirmation delivery")
        assert transfer.validate(src, dest, confirmation_delivery_reviewed=True)
        # A Google-only owner and an unconfirmed password account need both checks.
        src.execute("""update auth.identities set provider='google'
                       where user_id=(select id from auth.users where email='owner@directory.example')""")
        expect_stop(lambda: transfer.validate(src, dest, confirmation_delivery_reviewed=True), "Verify Google login")
        expect_stop(lambda: transfer.validate(src, dest, google_login_reviewed=True), "confirmation delivery")
        both = dict(google_login_reviewed=True, confirmation_delivery_reviewed=True)
        plan = transfer.validate(src, dest, **both)
        for table, fields, expected in plan:
            transfer.copy_table(src, dest, table, fields)
            assert transfer.count(dest, table) == expected
        transfer.verify_access(dest, **both)
        assert transfer.scalar(dest, """
            select email_confirmed_at is null and encrypted_password='test-only-marker'
              and confirmation_token='' and recovery_token='' and reauthentication_token=''
              and email_change_token_current='' and email_change_token_new='' and phone_change_token=''
            from auth.users where email='staff@directory.example'
        """)
        for table in ("auth.sessions", "auth.refresh_tokens", "auth.one_time_tokens"):
            assert transfer.count(src, table) == 1 and transfer.count(dest, table) == 0
        src.execute("update auth.users set email_confirmed_at=null where email='owner@directory.example'")
        expect_stop(lambda: transfer.verify_access(src, **both), "ownership")


def check_export(src):
    # The existing public file has exactly 30 fields. Do not emit even a public
    # profile slug or claim metadata when projecting a city-only owner listing.
    command = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-d", "service=directory_source",
               "-f", str(Path(transfer.__file__).with_name("export-public.sql"))]
    src.execute("update businesses set address=null, email='private@directory.example'")
    fields = set("""
        slug name_en name_zh_tw short_description_en short_description_zh_tw description_en
        description_zh_tw city region address service_area_text phone website menu_url services_json
        languages profession search_aliases price_range hours_json lat lng last_updated status
        verification_state accepts_wechat_pay accepts_alipay chinese_menu_or_forms newcomer_friendly
        category_slug
    """.split())
    for state in ("editor_verified", "claimed"):
        src.execute("update businesses set verification_state=%s", (state,))
        result = subprocess.run(command, capture_output=True, check=True)
        assert b"@directory.example" not in result.stdout
        document = json.loads(result.stdout)
        assert set(document) == {"version", "generatedAt", "listings"} and document["version"] == 1
        row, = document["listings"]
        assert set(row) == fields and row["slug"] == "rehearsal"
        assert row["city"] == "Mesa" and not row["address"] and row["verification_state"] == "claimed"
        assert transfer.scalar(src, "select verification_state from businesses") == state
    # Deliberately change only the disposable source, after copy verification.
    # Reestablish the valid fixture before testing each independent refusal.
    for mutation in (
        "update businesses set verification_state='unverified'",
        "update auth.users set banned_until=now()+interval '1 hour'",
        "update auth.users set deleted_at=now()",
        "update auth.users set email_confirmed_at=null",
        "update business_claims set business_slug='different'",
        "update business_claims set profile_id=null",
        "update business_claims set status='pending'",
        "update businesses set verification_state='claimed', owner_profile_id=null; delete from business_claims",
    ):
        src.execute("""
          update businesses set verification_state='editor_verified';
          update auth.users set banned_until=null, deleted_at=null, email_confirmed_at=now();
          update business_claims set status='approved', business_slug='rehearsal', profile_id=(select id from profiles);
        """ + mutation)
        result = subprocess.run(command, capture_output=True)
        assert result.returncode and not result.stdout and b"Reconcile approved claims" in result.stderr


def test_copy():
    temp = Path(os.environ["PGHOST"]).resolve()
    if not temp.name.startswith("directory-test.") or not temp.samefile(Path(os.environ["PGDATA"]).parent):
        raise RuntimeError("Use bash tests/sql/local-directory.sh --copy")
    with psycopg.connect(service="directory_source", autocommit=True) as src, \
            psycopg.connect(service="directory_target", autocommit=True) as dest:
        for db, name in ((src, "postgres"), (dest, "empty_copy")):
            addr, dbname, data = db.execute(
                "select inet_server_addr(), current_database(), current_setting('data_directory')"
            ).fetchone()
            if addr or dbname != name or not Path(data).samefile(temp / "data"):
                raise RuntimeError("Not the disposable rehearsal cluster")
        # Include an editor with no application profile yet and a regular owner.
        src.execute("""
          insert into auth.users (id, email, raw_app_meta_data, confirmation_token, recovery_token) values
            ('10000000-0000-0000-0000-000000000001','staff@directory.example','{"role":"editor"}','unused','unused'),
            ('10000000-0000-0000-0000-000000000002','owner@directory.example','{"role":"member"}','','');
          update auth.users set email_confirmed_at=now(), encrypted_password='test-only-marker';
          insert into auth.identities select id, 'email' from auth.users;
          insert into public.profiles (auth_user_id, slug, name, name_zh_tw, role, city, bio_en, bio_zh_tw)
            select id, 'owner', 'Owner', '業主', 'business_owner', 'Mesa', '', ''
            from auth.users where email='owner@directory.example';
          update public.businesses set owner_profile_id=(select id from public.profiles);
          insert into public.business_claims (business_id, business_slug, profile_id, claimant_name, email, status)
            select id, slug, owner_profile_id, 'Owner', 'owner@directory.example', 'approved' from public.businesses;
          insert into auth.sessions values (gen_random_uuid());
          insert into auth.refresh_tokens values (gen_random_uuid());
          insert into auth.one_time_tokens values (gen_random_uuid());
        """)
        for mutation, message in [
            ("update auth_profiles set role='member' where role='editor'", "staff role"),
            ("update auth_profiles set role='admin' where role='member'", "staff role"),
            ("update profiles set role='editor'", "staff role"),
            ("delete from auth_profiles where role='member'", "missing identity"),
            ("update auth.users set email_change='pending'", "pending identity"),
            ("delete from auth.identities", "supported login"),
            ("update auth.users set encrypted_password=''", "supported login"),
            ("update auth.users set email_confirmed_at=null", "ownership"),
            ("update auth.users set banned_until=now()+interval '1 hour'", "ownership"),
            ("update auth.users set deleted_at=now()", "ownership"),
            ("update profiles set auth_user_id=null", "ownership"),
            ("update business_claims set business_id=null", "ownership"),
            ("update business_claims set business_slug='other'", "ownership"),
            ("update businesses set owner_profile_id=null", "ownership"),
            ("update businesses set verification_state='unverified'", "ownership"),
            ("update business_claims set status='rejected'", "ownership"),
            ("delete from business_claims; update businesses set verification_state='claimed', owner_profile_id=null", "ownership"),
            ("update auth.identities set provider='other'", "identity provider"),
            ("alter table auth.identities alter column provider type varchar(128)", "schemas"),
            ("update businesses set hero_image='/media/business/test.webp'", "media"),
            ("create table shop_orders (n int); insert into shop_orders values (1)", "shop"),
            ("create table auth.mfa_factors (n int); insert into auth.mfa_factors values (1)", "migration needed"),
            ("""insert into directory_checkout_receipts
                  (session_id, mode, kind, business_id, owner_profile_id, amount_cents, state)
                  select 'cs_test_copy','test','listing_plan',id,owner_profile_id,100,'created'
                  from businesses""", "payment"),
        ]:
            check_invalid(src, dest, src, mutation, message)
        check_invalid(src, dest, dest, "insert into auth.sessions values (gen_random_uuid())", "sessions")
        check_confirmation(src, dest)
        with src.transaction(force_rollback=True):
            src.execute("update auth.identities set provider='google'")
            src.execute("update auth.users set encrypted_password=null")
            expect_stop(lambda: transfer.validate(src, dest), "Verify Google login")
            assert transfer.validate(src, dest, google_login_reviewed=True)
            src.execute("update auth.users set email_confirmed_at=null")
            expect_stop(lambda: transfer.validate(src, dest, google_login_reviewed=True), "ownership")
        for schema, table in [
            ("directory_review_archive", "business_corrections"),
            ("directory_review_archive", "directory_checkout_receipts"),
            ("directory_metric_archive", "directory_metric_daily"),
        ]:
            check_invalid(src, dest, src, f"create schema if not exists {schema}; "
                          f"alter table public.{table} set schema {schema}", "archived")
            check_invalid(src, dest, dest, f"create schema if not exists {schema}; "
                          f"create table {schema}.{table} (id int)", "archived")
        # A source which never installed the new features remains supported.
        with src.transaction(force_rollback=True):
            for table in transfer.NEW_TABLES:
                src.execute(psycopg.sql.SQL("drop table {} cascade").format(transfer.identifier(table)))
            assert len(transfer.validate(src, dest)) == len(transfer.TABLES) - len(transfer.NEW_TABLES)
        transfer.run()
        assert transfer.count(dest, "auth.users") == 0
        # A target failure after account rows stream in must roll everything back.
        dest.execute("alter table businesses add constraint rehearsal_error check (slug <> 'rehearsal')")
        try:
            transfer.run(apply=True)
        except psycopg.errors.CheckViolation:
            pass
        else:
            raise AssertionError("The rollback exercise did not reach the target constraint")
        assert transfer.count(dest, "auth.users") == transfer.count(dest, "public.auth_profiles") == 0
        dest.execute("alter table businesses drop constraint rehearsal_error")
        transfer.run(apply=True)
        for table in transfer.TABLES:
            if table == "auth.users":
                continue
            rows = psycopg.sql.SQL("select to_jsonb(t) from {} t order by 1").format(transfer.identifier(table))
            assert src.execute(rows).fetchall() == dest.execute(rows).fetchall(), table
        assert transfer.scalar(dest, "select count(*) from auth.users where confirmation_token='' and recovery_token=''") == 2
        assert transfer.scalar(src, "select count(*) from auth.users where confirmation_token<>''") == 1
        assert transfer.count(dest, "auth.sessions") == 0
        expect_stop(lambda: transfer.run(apply=True), "nonempty")
        check_export(src)
    print("Preflight refusals, rollback, copy, confirmation, public owner projection and session isolation passed.")


if __name__ == "__main__":
    test_copy()
