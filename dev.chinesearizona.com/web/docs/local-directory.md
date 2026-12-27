# Run an Arizona directory without a hosted database subscription

The private option runs PostgreSQL, PostgREST, and the open-source Auth service (GoTrue). It uses the existing client SDK. The application stores listing images locally. This avoids a managed plan and its network quota. It still relies on a maintained server, backups, and, for real email, an authorized sender. No part of this change orders a service or transfers a hosted account.

Use the [read-only export](directory-export.md) while a source is unavailable. A public export cannot recover accounts, private contact information, payments or ownership. The site fails closed on missing data. Keep other city sites on their own configured sources.

## Topology

- Give development and production separate Unix identities, sockets, databases, media roots, credentials, signing keys and backups. The program verifies socket ownership, file type and mode. The parent directory must also be private. Processes running under the same Unix account still have the same filesystem privileges.
- During testing, PostgreSQL 17.10, PostgREST 18.0 and GoTrue v2.200.0 ran on the same host, with four pooled connections in each service. Install approved packages for the target architecture, verify signatures or checksums and match the Auth migrations to the installed release. Rehearse under representative load before enabling either environment. Reserve headroom for Next.js builds and the other sites.
- Use a PostgreSQL cluster dedicated to this application. Bind only a protected local socket. Use authenticated local roles via peer mapping or SCRAM and a protected password file. Never enable network trust. The anonymous PostgREST role here has **server privileges**. It must never be served over TCP, exposed under a reverse proxy or accessible to a browser.
- Auth listens on a separate loopback port. Serve only the narrow Next.js account gateway publicly. Do not forward the GoTrue listener, admin path, REST socket or database. Keep session tokens, mail links, submitted data, query strings and database connection details out of access logs and tracing. Use encrypted storage and tightly restricted database logs. PostgreSQL may log rejected rows on COPY errors.
- The site uses a supported Node LTS for new installations. Qualify the same version for the build and running process. Preserve the previous environment and release for rollback.

## Coordinate deployments on the shared host

Development and production jobs and manual production rollback must contend for one
host lock. The default lock is in the release account's home. When homes differ, explicitly
provision one regular file in a trusted directory outside both checkouts and configure the
same absolute `VPS_BUILD_LOCK_FILE` for **both noninteractive release shells** before a
deployment. Application environment files are read too late. Grant lock-file access only
to the two release identities. Neither account should be able to remove, replace or
redirect the file. Verify the same device and inode and prove that a second locker waits
in an isolated rehearsal. If the setting is unavailable or the file is busy, stop and
resolve it before promotion. Never remove an active lock.

Check that each identity can access its own approved Git source, build root, PM2 home,
runtime and matching Node interpreter. Keep private configuration and database sockets
separate. Retain the [reviewed read-only standby](directory-export.md) during cutover.

## Qualify the runtime before a change

The older host uses Node 20.20.2. It is [out of support](https://nodejs.org/en/about/previous-releases). The deployment gate keeps the legacy build and adds a clean verification job on [Node 24.24.0 LTS](https://nodejs.org/download/release/v24.24.0/). That job also exercises a private, disposable PostgreSQL cluster using the standard runner binaries. Repeat the local schema and restore tests using the exact target PostgreSQL version. The CI job does not change the host.

1. Record the approved Git commit, the existing runtime and npm versions, the PM2 interpreter and startup environment, and the rollback build. Preserve runtime files, reviewed backend settings, secrets and media under their respective site identities. Do not print the environment or PM2 process dumps to CI logs.
2. Before any approved switchover, have the host operator stage the new runtime side by side under the correct service identity. Check the official signed release manifest for the host architecture. Pin the build process, PM2 interpreter and worker commands to the same reviewed runtime. Leave the previous binary intact. Other city processes must retain their own configuration.
3. In isolated development use a clean checkout of the reviewed SHA, the committed lockfile and a fresh install. Run `npm ci`, `npm run security:audit`, `npm run verify`, `npm run e2e` with its test configuration and `bash tests/sql/local-directory.sh`. Smoke the full candidate with the selected mode and minimum visible count as described in [directory-export.md](directory-export.md). Check both languages, media, a synthetic login, an inquiry, one owner change and independent city routes. Do not share a compiled tree or native dependencies between Node versions.
4. Check the browser on a clean build with the exact intended public origins. Stop other builds and use a fresh checkout if the origin or data mode changes. An HTTP 200 by itself can miss a broken client bundle. With an isolated server already running on loopback and Chromium installed, run `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3377 npm run e2e -- directory-accessibility.spec.ts` outside CI. Substitute the actual isolated origin. Confirm that navigation, sign-in, guide links and forms work after the page becomes interactive. Check keyboard and screen-reader paths separately from automated accessibility checks.
5. Promote through the existing reviewed workflow only after a verified backup and restore. Confirm the exact SHA from health, the service interpreter, the returned mode, expected data, write capability or read-only restriction, and error logs. Keep this runtime change separate from any irreversible data switch.
6. If checks fail, stop traffic to the failing release and use the protected rollback for the prior known-good build with its matching runtime, paths and credentials. If writes reached a new database, preserve and reconcile them before allowing writes on the old one. An unavailable hosted backend is not a recovery target. Use a previously verified, unexpired read-only source when appropriate and keep writes paused until full service is restored.

## Prepare an isolated target

Run from the web directory. Use a fresh cluster, a persistent operator role named `postgres`, protected libpq service settings, no active applications, and a reviewed restore plan. Leave existing projects intact. All installation actions belong to the approved release process.

1. Create the isolated database and the roles in [init-roles.sql](../scripts/directory/init-roles.sql). This script refuses existing roles or public/auth tables. Set credentials through the secret manager only. Grant no browser logins or superuser privileges to the services.

   ```sh
   umask 077
   PGSERVICE=directory_target psql -X -v ON_ERROR_STOP=1 -f scripts/directory/init-roles.sql
   ```

2. Run the matching Auth binary’s `migrate` subcommand as `supabase_auth_admin` using its private service environment. Set these values outside Git.

   | Setting | Value |
   | --- | --- |
   | GOTRUE_DB_DRIVER | postgres |
   | GOTRUE_DB_DATABASE_URL | Private local URI for the auth role and target database |
   | GOTRUE_DB_NAMESPACE and DB_NAMESPACE | auth |
   | GOTRUE_DB_MIGRATIONS_PATH | Absolute directory of migrations from the exact Auth release |
   | GOTRUE_DB_MAX_POOL_SIZE | 4 initially |
   | GOTRUE_API_HOST | 127.0.0.1 |
   | GOTRUE_API_PORT and PORT | Dedicated unprivileged port, also used by LOCAL_AUTH_PORT |
   | GOTRUE_SITE_URL | Exact HTTPS site origin with no trailing slash |
   | API_EXTERNAL_URL | The same origin followed by /auth/v1 |
   | GOTRUE_URI_ALLOW_LIST | The same site’s permitted callbacks only. Exclude other hosts. |
   | GOTRUE_JWT_SECRET | Independent high-entropy secret for this installation |
   | GOTRUE_JWT_AUD and GOTRUE_JWT_DEFAULT_GROUP_NAME | authenticated |
   | GOTRUE_JWT_ADMIN_ROLES | service_role |
   | GOTRUE_MAILER_AUTOCONFIRM | false |
   | GOTRUE_EXTERNAL_EMAIL_ENABLED | true only for configured email accounts |

3. Select **one** setup path. Use a fresh target after a failed initialization. Check the exact versions of the SQL files under review. The setup includes the directory-specific migrations in dependency order, no shop installation, and the minimal role grants. Never run local permissions on a managed project.

   **Restore ownership and accounts**. Use the copy target without seeded category IDs. First run the preflight only.

   ```sh
   PGSERVICE=directory_target psql -X -v ON_ERROR_STOP=1 -v copy_target=1 -f scripts/directory/setup-schema.sql
   python3 scripts/directory/copy_directory.py
   ```

   **Disposable public-data rehearsal**. Only for a new installation without accounts, owner links, claims or orders. Review the export first. The SQL intake rejects additional fields, unapproved or held entries, stale exports and existing users. It also rejects `claimed` rows because it cannot reconstruct their ownership. Use a purpose-built unowned fixture for this exercise. Never remove a claim label to make a real transfer pass.

   ```sh
   PGSERVICE=directory_target psql -X -v ON_ERROR_STOP=1 -f scripts/directory/setup-schema.sql
   PGSERVICE=directory_target psql -X -v ON_ERROR_STOP=1 -f scripts/directory/intake.sql < "$PRIVATE_DIR/directory.candidate"
   ```

## Restore the real data on a trusted machine

Use [libpq services](https://www.postgresql.org/docs/17/libpq-pgservice.html) named `directory_source` and `directory_target`. The operator provisions a trusted, direct source connection using certificate verification, a private local Unix destination, and owner-only service and password files. Keep all credentials out of process arguments, repository files, CI output and chat. Use Python 3 with [Psycopg 3](https://www.psycopg.org/psycopg3/docs/basic/copy.html) in a private operator environment. The rehearsals used 3.2.9 and 3.3.11. The CI test environment pins the pure Python packages and uses the system libpq.

- The preflight opens a read-only source transaction. It checks column types, expected tables, an empty local target and identity providers. It stops on storage objects or dependent business media, nonempty shop tables, unsupported auth methods, MFA or pending identity changes. Resolve those separately with the data owners. A missing application profile is allowed for a user who has never visited the site. Elevated roles must agree across Auth metadata, the auth profile and any application profile. Ordinary users may hold a claim-approved owner role.
- Check owner access separately. Every assigned owner needs a matching approved claim, an `editor_verified` or `claimed` listing and a confirmed, active identity. Every `claimed` listing needs an owner link. Each approved claim must still agree with its business, owner and any recorded slug. A transferred business may have older approved claims. Reconcile that history without reassigning it to the current owner. Preserve an auditable record of transfers. A missing login path stops the copy.
- If any email/password account still needs confirmation, independently verify delivery, resend, link expiry and a successful confirmation with a synthetic account in the isolated target environment. Check that the intended site can offer the same working path. Only then pass `--confirmation-delivery-reviewed` to **both** the preflight and copy commands. This acknowledges the check without sending mail, confirming users or enabling a provider. The transfer clears old tokens and preserves unconfirmed status. If delivery is unavailable, keep the site read-only.
- When an account needs Google, test the exact authorized callback in isolation, verify that sign-in returns to the expected account and that the provider is available in the intended environment. Only then pass `--google-login-reviewed` to both the preflight and copy commands. This acknowledges the separate check. It cannot configure or validate OAuth. Leave the site read-only if a required login is unavailable.
- If both reviews apply, provide both flags on each invocation. Neither flag overrides the ownership checks. Repeat the checks against the frozen source before adding `--copy-to-empty-local`.
- Check both databases for tables left by rollback in `directory_review_archive` or `directory_metric_archive`. Their presence stops migration even with empty or re-created public tables. Review the archived data and restore it through the matching reviewed migration in a protected copy. Keep the original and verify history before retrying.
- Freeze checkout, webhooks and ad delivery and reconcile provider activity with the ledger. When there are paid rows, run [the read-only history check](../scripts/directory/check-payment-history.sql) in a trusted environment with the receipts migration installed. It must return true. The copy checks both sides for unmatched contracts, outstanding orders, test transactions, refunds and click debits. Pending, ambiguous, legacy manual and mixed-mode contracts need separate review. A successful database check cannot establish that the provider settled a charge or resolve missed webhooks. Never fabricate receipts or flip test records to live. Use a fresh, isolated development database for testing.
- If a stop occurs, use the latest intact backup and a reconciliation plan approved for the affected feature. Keep the private source available for comparison. Credentials, raw messages and private data must stay out of bug reports.
- Take a verified protected backup. Stop writers and workers. Recount users, identities, owner links, claims, invoices, data tables, corrections and editorial holds. No new intake can occur until the one-way operation has finished. Run `python3 scripts/directory/copy_directory.py --copy-to-empty-local` in the operator environment. This streams allowlisted columns and password hashes through PostgreSQL COPY without writing an intermediate dump. It validates counts, foreign keys and elevated roles and commits the target transaction only on success. A failed attempt leaves the source unchanged. Check the target before retrying after an uncertain commit.
- The program deliberately does not copy old login sessions, ongoing sign-in flows, one-time links, auth audit events, shop data, worker files or object storage. Existing users sign in again. Unconfirmed users need a fresh confirmation link. Preserve the original until the owner has verified all needed records and an independently restored backup. For projects with other feature sets, consult the [platform restore guide](https://supabase.com/docs/guides/self-hosting/restore-from-platform) and plan an extension before touching runtime data.
- Copy protected application media and any approved public news archive separately. Reconcile manifest counts and paths, test a representative image, and keep the [news worker](radar-local-archive.md) stopped until authorized. Private listing details, proofs and contact addresses must stay out of the public projection.

## Connect the services

Create the socket parent and image directory outside the release as the application account with mode 0700. Keep the private service environment separate from the browser build. Configure [PostgREST](https://docs.postgrest.org/en/stable/references/configuration.html) with the following values.

| Setting | Value |
| --- | --- |
| PGRST_DB_URI | Private local database URI for directory_api |
| PGRST_DB_SCHEMAS | public |
| PGRST_DB_ANON_ROLE | service_role |
| PGRST_DB_CONFIG | false |
| PGRST_DB_POOL | 4 initially |
| PGRST_SERVER_UNIX_SOCKET | Absolute socket path inside the private directory |
| PGRST_SERVER_UNIX_SOCKET_MODE | 600 |
| PGRST_LOG_LEVEL | warn |

Use a service supervisor with the Next.js application identity for PostgREST. Verify that there is no REST TCP listener. Keep the Auth service and database under separate least-privilege identities. Check readiness as the application identity. This probe returns a boolean and changes no data.

```sh
curl --fail --silent --unix-socket "$DIRECTORY_REST_SOCKET" \
  -H "Content-Type: application/json" -d '{}' http://localhost/rpc/directory_write_ready
```

Configure the web release with `DIRECTORY_SOURCE=local`, `DIRECTORY_REST_SOCKET`, `DIRECTORY_IMAGE_ROOT`, an independent long random `DIRECTORY_VISITOR_KEY`, and `RADAR_STORAGE_MODE=file`. Use the approved private runtime directory for news and the other file-backed services. Do not carry over hosted URL or service key settings. Writable local releases require a responsive account service. Set `LOCAL_AUTH_PORT` and use the exact same HTTPS origin for `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_AUTH_ORIGIN` at **build and runtime**. A changed public setting needs a new build.

### Account links and notifications

Keep `AUTH_EMAIL_DELIVERY` and `AUTH_GOOGLE_LOGIN` disabled unless each path has passed its real acceptance test. For email, configure the approved Auth SMTP sender, relay, rate limits and TLS. Point `GOTRUE_MAILER_TEMPLATES_CONFIRMATION` and `GOTRUE_MAILER_TEMPLATES_RECOVERY` to `/account-mail/signup.html` and `/account-mail/recovery.html` on that same site. Set the corresponding `GOTRUE_MAILER_URLPATHS_*` verification paths to `/auth/v1/verify`. Use bilingual subjects. Check that the service can retrieve both templates. The [template variables](https://supabase.com/docs/guides/auth/auth-email-templates) carry a one-time code in a URL fragment. The account page clears that fragment and waits for the visitor to press a button before calling [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp). Disable mail link rewriting. Test signup, resend, expired links, recovery and a new login in both languages before setting `AUTH_EMAIL_DELIVERY=enabled`.

Google requires its own authorized provider configuration and the new exact callback URL. Do not enable it merely because a provider existed on the previous platform. Staff alerts are [configured separately](notification-delivery.md). Neither a local inbox nor outbound SMTP creates an inbound email domain.

## Acceptance, rollback and ongoing operation

1. In an isolated Python environment install the test client using `python -m pip install --only-binary=:all: --require-hashes -r tests/sql/copy-requirements.txt`. Run `bash tests/sql/local-directory.sh --copy` and `bash tests/sql/directory-checkout-races.sh` as an unprivileged user with PostgreSQL 17 tools on PATH. It creates and removes a temporary socket-only cluster with a tiny auth fixture and exercises the schema, invalid exports, restricted permissions and a backup restore. Also test the real Auth version, server sign-in and the complete account flow on a private test database.
2. Run `npm ci`, `npm run verify` and the reviewed CI checks. Follow the existing development deployment workflow. Use the [mode-aware smoke checks](directory-export.md) with the exact release SHA and reviewed count floor. Require HTTP 200 and passing PostgreSQL, write and Auth probes. Confirm `accountService.required` is true. Missing account settings block activation even if PostgreSQL is healthy. Also confirm a known database-only listing, a withdrawn slug, both language versions, a stored test inquiry, a private claim, staff approval and a withdrawal. An HTTP health check alone cannot prove email delivery or data parity.
3. Have the reviewer verify the exact commit and production configuration. Use the protected promotion workflow. Check both locales, owner logins, staff permissions, public count, latency and notifications again. The application workflows do not install PostgreSQL, mail or Auth.
4. Before rollback, stop new writes and reconcile changes after the cutover. Preserve the failing target for diagnosis. Restore the previous application, database, media and build settings as a matched set, then run the previous mode’s smoke checks. If the previous backend is unavailable, use a current reviewed read-only export or a retryable error. Never reconnect to a stale source while accepting writes.
5. Keep encrypted, independently stored [PostgreSQL backups](https://www.postgresql.org/docs/17/app-pgdump.html), the versioned role setup, application media and protected secrets. Verify them in a separate empty cluster using [single-transaction restore](https://www.postgresql.org/docs/17/app-pgrestore.html), then compare counts, permissions and login behavior. Monitor free disk, backup age, connection saturation, latency, error rates and mail queues. Rehearse restores after schema or service upgrades. No backup schedule or paid service is enabled by this change.

## Local browsing with moderated submissions

Set `DIRECTORY_SOURCE=local` and `DIRECTORY_PUBLIC_INTAKE_ONLY=1` together at build time and runtime to keep accounts and checkout closed during a move. Use a dedicated single-site origin. Set `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_AUTH_ORIGIN` to its HTTPS origin. Leave hosted keys, SMTP and payment credentials out. Use `EMAIL_TRANSPORT=disabled`, `AUTH_EMAIL_DELIVERY=disabled`, `AUTH_GOOGLE_LOGIN=disabled` and `DIRECTORY_METRICS=off`. Keep the database API on its owner-only Unix socket, with a separately protected visitor digest key and local media directory. Keep the identity service and publishing jobs stopped until their own checks pass.

Allow same-origin JSON POSTs only to `/api/directory/corrections`, `/api/directory/inquiries` and `/api/advertise/inquiries` with contact messages only on the last endpoint. Limit request bodies at the reverse proxy. Forward the verified host and origin, and strip authentication cookies, credentials and server-action headers. Keep the application and its database API private. The health endpoint still checks local reads and write permissions. Account service availability is optional only while sign-in is closed. Set `SMOKE_EXPECTED_DIRECTORY_MODE=local` and `SMOKE_EXPECTED_PUBLIC_INTAKE_ONLY=1` on a separate smoke runner. Require a tested read-only fallback before switching the host.

A designated operator should check the private correction, business inquiry and site contact queues. Submissions do not automatically publish, send mail or promise a reply. Avoid storing customer details in deployment logs. Preserve any new submissions if routing returns to a snapshot. Verify identity providers, transactional delivery, access policies, approved ownership and a fresh backup before clearing the flag in a new release. Clearing the flag changes the meaning of the deployment, so retain a separate build and rollback record.
