"""Synthetic source and destination, provisioned only by local-directory.sh."""
import os
from pathlib import Path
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


def test_copy():
    temp = Path(os.environ["PGHOST"])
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
          insert into auth.identities select id, 'email' from auth.users;
          insert into public.profiles (auth_user_id, slug, name, name_zh_tw, role, city, bio_en, bio_zh_tw)
            select id, 'owner', 'Owner', '業主', 'business_owner', 'Mesa', '', ''
            from auth.users where email='owner@directory.example';
          update public.businesses set owner_profile_id=(select id from public.profiles);
          insert into auth.sessions values (gen_random_uuid());
        """)
        for mutation, message in [
            ("update auth_profiles set role='member' where role='editor'", "staff role"),
            ("update auth_profiles set role='admin' where role='member'", "staff role"),
            ("update profiles set role='editor'", "staff role"),
            ("delete from auth_profiles where role='member'", "missing identity"),
            ("update auth.users set email_change='pending'", "pending identity"),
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
    print("Preflight refusals, rollback, copy, profile dates, role and session isolation passed.")


if __name__ == "__main__":
    test_copy()
