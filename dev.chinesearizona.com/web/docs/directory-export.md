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

## Withdrawals and rollback

The optional top-level suppressedSlugs array removes entries immediately. To correct or withdraw a
listing, publish a freshly reviewed candidate with the same or a newer genuine source timestamp.
Replace the final file with an atomic rename on the same filesystem. Do not refresh dates on old
data. Readers check file identity and expiry on every access. An export expires after 30 days.
If a backup would restore a withdrawn listing, keep the directory unavailable until corrected.
Monitor the date and refresh before expiry. Run an independent read-only audit after any change.

To return to database mode first verify public credentials, owner access and all pending writes on
the correct environment. Reconcile holds and corrections, compare slugs, test an inquiry, then
remove DIRECTORY_SOURCE and DIRECTORY_SNAPSHOT_PATH through the reviewed release process.
Confirm the database health probe, a known live record and all paused controls. Never infer
database recovery from a healthy read-only snapshot.
