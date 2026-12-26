# Arizona public directory continuity

The normal source is the database. Credentials missing in production never enable demo data.
The snapshot is an explicit, temporary read-only option for a verified export. It is not a
database backup. A missing, expired, or invalid file produces a retryable HTTP 503 on directory
URLs. Other metros keep their own datasets. Do not use this mode to accept leads or payments.

## Prepare a release

1. Use a trusted read-only connection to the intended environment. Never paste database
   credentials into a command line, a ticket or a public log. With libpq service configuration
   already in place, set a restrictive umask and export outside Git and the document root.

   ```sh
   umask 077
   psql -X -qAt -v ON_ERROR_STOP=1 -f scripts/directory/export-public.sql > "$PRIVATE_DIR/directory.candidate"
   ```

2. Independently check the source date, row count, exact slugs and active editorial holds.
   Inspect free text for personal information, vendor support numbers, outdated hours and
   email addresses. Redact any emails from descriptions. Exclude listings under review.
   The file must contain only the projected columns. Every record must be live. Do not include
   reservations, promoted placements, arbitrary media, owner emails, IDs, auth data or claims.
3. From the web checkout run the contract tests and dry run the candidate with the same code as
   production. The last command is for an isolated development server with no public exposure.

   ```sh
   npm exec -- vitest run tests/directory-snapshot.test.ts
   DIRECTORY_SOURCE=snapshot DIRECTORY_SNAPSHOT_PATH="$PRIVATE_DIR/directory.candidate" \
     NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3300 npm run start -- -H 127.0.0.1 -p 3300
   ```

4. Verify /api/health reports readOnly, mode snapshot, the reviewed date and the expected export
   count. The count is after the optional withdrawal list and before normal public visibility
   checks. Compare /business and /zh/business against the eligible set by slug. Check the
   sitemap, one known missing slug (404), a withdrawn slug (404), one valid detail page (200),
   direct phone and website links, and paused changes (503). Check English and Chinese pages.
   Run the repository's normal review and release workflow. Environment settings belong to the
   respective service manager. Never copy an export into a public directory or commit it.

## Check the intended release mode

Run these read-only checks from the web checkout against the reviewed candidate. Set
`CANDIDATE_URL` to its origin and `REVIEWED_SHA` to the Git SHA baked into the build.
Set `PUBLIC_MINIMUM` to the approved floor for **visible** Arizona listings. Health reports
the snapshot count before visibility filtering, so those numbers can differ.

```sh
SMOKE_BASE_URL="${CANDIDATE_URL:?}" SMOKE_EXPECTED_GIT_SHA="${REVIEWED_SHA:?}" \
  SMOKE_EXPECTED_DIRECTORY_MODE=snapshot SMOKE_MIN_DIRECTORY_COUNT="${PUBLIC_MINIMUM:?}" \
  SMOKE_SKIP_PUBLIC_DOMAINS=1 npm run smoke:dev
```

For the full local PostgreSQL release, run the same check with the local target.

```sh
SMOKE_BASE_URL="${CANDIDATE_URL:?}" SMOKE_EXPECTED_GIT_SHA="${REVIEWED_SHA:?}" \
  SMOKE_EXPECTED_DIRECTORY_MODE=local SMOKE_MIN_DIRECTORY_COUNT="${PUBLIC_MINIMUM:?}" \
  SMOKE_SKIP_PUBLIC_DOMAINS=1 npm run smoke:dev
```

Export the expected mode **in the process running the smoke script**. The plain Node command
does not load Next.js environment files. An explicit `SMOKE_EXPECTED_DIRECTORY_MODE` wins
over an exported `DIRECTORY_SOURCE`. Without either variable, the script keeps the legacy
checks and cannot certify the backend. Never infer the promotion target from the health
response. Omit `SMOKE_SKIP_PUBLIC_DOMAINS` for the normal cross-domain release check.

- `local` requires a writable directory and passing required PostgreSQL and write capability
  probes. A healthy read-only export fails this gate. Account service checks apply whenever
  required by the deployment.
- `snapshot` requires a current, nonempty export, paused writes and the read-only notice in
  both languages. GET requests to `/add-business` and `/api/directory/inquiries` must return
  the expected 503 messages with a positive Retry-After delay. No form or lead is submitted.
- `database` verifies a writable hosted directory and its required public and connectivity
  probes. Use this target only for a reviewed return to the hosted source.

All three targets verify the first page in both languages. The default visible floor is one
for a staged snapshot and 24 for either database. Use the reviewed floor during promotion
to catch a partial import. The other city domains retain their independent minimum of 200.
These GET checks do not exercise an actual write. Verify a controlled inquiry and its inbox
delivery in the isolated development environment before promotion.

## Withdrawals and rollback

The optional top-level suppressedSlugs array removes entries immediately. To correct or withdraw a
listing, publish a freshly reviewed candidate with the same or a newer genuine source timestamp.
Replace the final file with an atomic rename on the same filesystem. Do not refresh dates on old
data. Readers check file identity and expiry on every access. An export expires after 30 days.
If a backup would restore a withdrawn listing, keep the directory unavailable until corrected.
Monitor the date and refresh before expiry. Run an independent read-only audit after any change.

To restore writes, verify the destination schema, permissions, owner access and pending writes.
Reconcile holds and corrections and compare slugs. Restore the matching build and environment
together through the reviewed release process. Remove `DIRECTORY_SNAPSHOT_PATH` and explicitly
set `DIRECTORY_SOURCE=local` for the private PostgreSQL service. Unset `DIRECTORY_SOURCE` only
when returning to the hosted backend. Repeat the selected mode check against the restored SHA,
then confirm a known live record and the previously paused controls.
