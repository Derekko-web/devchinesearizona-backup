# Restoring a local directory to a clean PostgreSQL cluster

Use this procedure for a trusted backup of the standalone installation in [local-directory.md](local-directory.md). A hosted project uses the separate copy procedure. A public read-only export contains no accounts.

## Rehearsal and recovery

1. Pick the recovery point and stop writes, workers and external delivery on the isolated rehearsal. For an incident, retain the failing database, media and any newer transaction history. Keep public traffic and payment callbacks off the recovery target. Reconcile changes since the backup before accepting writes. Restore first on a server that cannot reach users, billing, or production services.
2. Check the provenance and integrity of the backup, application commit, versions, extensions, encoding, locale, service identities, role definitions, database settings, ACLs and separate media manifest. Keep the encrypted archive and restricted logs outside the web tree. Restoring an untrusted archive can execute arbitrary SQL. A [single database dump](https://www.postgresql.org/docs/17/app-pgdump.html) excludes cluster roles and other global configuration. Test the exact recovery inputs after changing the setup.
3. Start a fresh isolated PostgreSQL 17 cluster with matching, protected local access. Check the destination identity and confirm it has no users or objects from an earlier attempt. From the release's web directory, use a protected libpq service for the **new** maintenance database and the approved database owner. No login secrets belong in the command line. For the unmodified role set, initialize roles once in the empty maintenance database. The script also creates an auth schema there. Create a different application database from `template0`. Nothing else should initialize its schema.
4. Restore into the empty application database with its own protected service. Keep ownership and grants. [Single-transaction restore](https://www.postgresql.org/docs/17/app-pgrestore.html) rolls back the archive if a required role, extension or object is missing. A pipeline must propagate failures and keep the target isolated. Never retry by omitting owners or ACLs. The example assumes both service entries point only at the isolated destination and the recovery name has been checked.

```sh
set -eu
PGSERVICE=restore_maintenance psql -X -v ON_ERROR_STOP=1 -f scripts/directory/init-roles.sql
PGSERVICE=restore_maintenance psql -X -v ON_ERROR_STOP=1 -c 'CREATE DATABASE directory_recovery TEMPLATE template0'
pg_restore --exit-on-error --single-transaction --dbname='service=restore_application' "$TRUSTED_ARCHIVE"
```

5. Restore approved database-level privileges, connection limits and settings separately because the example creates the database outside the archive. Use approved role mappings or independently managed credentials. Do not run `setup-schema.sql` or bootstrap Auth over a full restore. Compare user and identity counts, confirmation state, staff roles, owner links, claims, business IDs, reports, media, receipts and audit history with the backup point. Do not output private values. Check schema ownership, row-level security, role membership, login restrictions, default privileges and policy behavior. Test the private service socket and verify disallowed reads and writes fail.
6. Restore separately versioned images, news files, secrets and application code using matching permissions. Reject dangling file references and verify representative images by content. Review sessions, recovery links and pending invitations with the identity operator. A full database restore can bring back old tokens or revoked sessions. Keep Auth inaccessible until they have been reconciled or invalidated. Test real sign-in, refresh, owner and staff permissions, and both languages with isolated test identities. Keep Google and sender delivery off until separately authorized and verified.
7. Check a known public record, withheld slug, sitemap, account state and an isolated reversible write. Compare the actual mode, build and count in health and smoke output. Run the protected release process only after operator review. A restored database may change transaction IDs. Revalidate migration journals and reconcile manually from the backup if version guards refuse rollback. Never weaken the guards.
8. Record recovery time, point in time, data loss window, failed probes and corrective action. If restoration fails, keep the failed target disconnected and use an intact, reviewed read-only export or the service-unavailable response while investigating.

## What CI proves

With the [test dependencies](../tests/sql/copy-requirements.txt) installed, run `bash tests/sql/local-directory.sh --copy` as an unprivileged account. It populates fictional users and a claim, exercises the migration, dumps the copy and creates a second disposable socket-only cluster. The initial restore must fail without roles and leave no application tables behind. Role bootstrap and the next restore must preserve the synthetic identity and ownership checks, role isolation and a working synchronization trigger. Both clusters use private disposable test directories. Never reuse the test authentication settings for a deployed server.

The small Auth fixture models database behavior. It does not test real sign-in, real backups, external providers, encryption, retention, nondefault role mappings or operational recovery time. Test these independently before promotion.
