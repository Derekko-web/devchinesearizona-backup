# Arizona public directory continuity

The normal source is the database. Credentials missing in production never enable demo data.
The snapshot is an explicit, temporary read-only option for a verified export. It is not a
database backup. A missing, expired, or invalid file produces a retryable HTTP 503 on directory
URLs. Other metros keep their own datasets. Do not use this mode to accept leads or payments.

## Approve bilingual changes

Public copy and evidence belong in a private editorial batch. Keep the review notes, source rows, contact details and rollback data outside this repository. A code change alone does not install the reviewed copy.

1. Compare each exact slug, original update time and existing values to the source for both languages. Stop on a newer edit, a disputed owner, a conflicting name or a changed business identity. Have a reviewer confirm the two summaries and two longer descriptions as pairs. A staff or owner edit to a complete bilingual description now takes precedence over an older English copy override. Website and location holds remain independent.
2. Separate confirmed languages from translated menus, interpreter availability and advertisements. Check professional credentials against the public regulator where applicable. Never infer them from a name or a shopping center listing. Distinguish an unresolved location from a proven closure.
3. Use fresh identities for new tenants. Do not transfer claims, images, reviews, advertising or payment history from their predecessors. Perform data changes in the reviewed order on a private copy, without public traffic. Apply the full set of holds before serving readers. Reconcile the export against the expected visible set and verify that suppressed or disputed pages return 404 in both languages.
4. Compare the application hold list in `src/lib/business-directory-overrides.ts` with both SQL lists. The automated agreement test covers all three. If a business reopens, require current evidence and review the original contacts before removing the hold everywhere. An extra emergency hold can be applied via `suppressedSlugs` in the next signed-off projection.
5. Test the guide links and plaza searches. The Mesa location and its tenants should match in English and both Chinese scripts. A nearby branch mentioned only in prose should stay out. Check the supermarket and dining subsets independently.

## Prepare a release

1. Use a trusted read-only connection to the intended environment. The operator needs a
   complete view of business categories, listings, ownership links, claim decisions and
   the corresponding Auth account status. Use a protected copy if necessary. Do not grant
   the website or a browser access to Auth tables for this operation. Never paste database
   credentials into a command line, a ticket or a public log. With libpq service configuration
   already in place, set a restrictive umask and export to a **new** file outside Git and
   the document root.

   ```sh
   (
     umask 077
     set -C
     psql -X -qAt -v ON_ERROR_STOP=1 -f scripts/directory/export-public.sql > "${PRIVATE_DIR:?}/directory.candidate"
   )
   ```

   The read-only transaction checks ownership before emitting any rows. Every assigned
   owner needs a matching approved claim and an active, confirmed account. An orphan
   `claimed` state, an assigned owner on an `unverified` row, a conflicting approval,
   a mismatched recorded slug or incomplete access stops the export. Discard an incomplete
   candidate. Preserve the previous file and reconcile any transfers privately before retrying.

2. Independently check the source date, row count, exact slugs and active editorial holds.
   Compare verified labels in both languages, including approved owners with only a city.
   The export represents their `editor_verified` rows as `claimed` in the public file.
   It leaves the database unchanged and includes no profile, claim or account identifiers.
   This label cannot grant account access or reconstruct a private ownership link.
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

## Configure the release checks

Use the approved environment configuration for **each site independently**. Dev reads the
web checkout's environment files. Production reads its own release directory, where
`.env.local` links to production's `shared/.env.local`. Both use Next's production file order
for the three keys below. The first definition of each key wins in `.env.production.local`,
`.env.local`, `.env.production`, then `.env`. Check for higher-priority overrides before a
cutover. The release scripts ignore inherited SSH settings for these keys. Use literal
values, without variable expansion or shell commands.

| Setting | Release behavior |
| --- | --- |
| `DIRECTORY_SOURCE` | Selects the runtime backend. Use `local` for PostgreSQL, `snapshot` for a reviewed export, or leave unset for hosted service. |
| `SMOKE_EXPECTED_DIRECTORY_MODE` | Optional assertion of `local`, `snapshot` or `database`. Defaults to the configured source. A conflict stops deployment before restart. An assertion alone cannot enable local or snapshot mode. |
| `SMOKE_MIN_DIRECTORY_COUNT` | Optional positive integer for the minimum number of visible Arizona listings. Without a mode, specifying only the count checks the hosted database. |

With all three keys absent, legacy checks still apply. A release that predates the selector
can run the legacy checks but cannot qualify a new source. Keep the existing protected
release workflow and approvals. The job checks the deployed SHA as well as the approved
directory settings. The other cities keep their existing checks.

For each build the workflow records only the three validated settings in
`directory-releases/<sha>.json` under that site's private runtime data root. Keep the
record with the corresponding release through the rollback window. The release record is immutable. A changed source, expected mode or minimum
requires a fresh reviewed SHA. Both workflows recheck the serving SHA without a rebuild
or restart when these settings match. A conflicting repeat deployment stops.
Browser-visible settings such as a changed public origin also require a fresh build.

Before changing source, verify the previous backend and its access settings will still work
through the rollback window. The record contains no credentials, paths, data, or copies of
the environment files. Retain the previous reviewed secret configuration separately. The
automatic recovery and protected production rollback restore the previous source, mode and
count from that build's record. A pre-selector release reverts to its hosted defaults.
If other environment settings changed incompatibly, restore the matching private
configuration through the approved environment procedure before rolling back. Confirm the
restored SHA, health, directory count and account availability afterward.

## First use and recovery

Before a merge that can deploy development, stage its approved settings. Check that
production has a separate copy and its own configuration before promotion. Hold other
merges until the intended, still-current main revision passes Dev CI and the actual VPS
deployment step. Confirm that exact revision is serving development, then select the
same full SHA through the protected production workflow. A successful job that skipped
deployment does not prove which revision is live.

When the old hosted source is unavailable, a pre-selector build cannot restore directory
service. The first promotion has no proven automatic fallback until a working, compatible
release has been retained. Rehearse recovery on an isolated copy, agree on the downtime
risk and keep writes paused. Stop if recovery requirements cannot be met. An unapproved
build or an out-of-date file cannot serve as the emergency source.

1. Keep dev and production separate. Stage the approved export outside Git and the document
   root under each site's service identity. Use a private, absolute, persistent
   `DIRECTORY_SNAPSHOT_PATH` in its approved environment file. Retain the prior configuration
   and any files needed for rollback. A release never uploads an export or changes account,
   billing, email or database configuration.
2. For a first read-only release, set `DIRECTORY_SOURCE=snapshot`,
   `SMOKE_EXPECTED_DIRECTORY_MODE=snapshot` and a reviewed `SMOKE_MIN_DIRECTORY_COUNT`
   for the publicly visible set. Use a fresh reviewed commit. For a full private release,
   use `local` for both mode values, follow [local-directory.md](local-directory.md) and
   qualify the real account service and providers first.
3. Keep the normal verified-main dev deployment and protected production approval.
   Both run `node scripts/directory/check-release.mjs` for snapshot and local candidates
   after the build, before restarting PM2. It uses an ephemeral loopback listener with
   a request token. It verifies the build manifest’s deployment ID against the target SHA.
   It checks the candidate’s actual health and rendered English and
   Chinese listing counts using synthetic GET requests. It follows no redirects. A local
   release needs writable PostgreSQL and a responding same-origin GoTrue service. A
   snapshot needs a valid current file, paused writes and both read-only notices.
   The public smoke checks still run after activation. PM2 saves only after they pass.
4. A pre-selector release can revert to its hosted defaults. For an existing selector-based
   release, preserve its original settings record. A missing or conflicting record stops
   the operation. Restore a verified original record from a protected backup. Do not guess
   values or overwrite it. A snapshot or local rollback also needs the preflight command
   in the target build, its working dependencies and compatible private runtime settings.
   When an older target lacks these, prepare a fresh reviewed recovery build with that
   command before the switch.
5. Dev still builds in its existing checkout. A failed preparation attempts to restore
   the prior checkout and any replaced build without restarting PM2. An activation failure
   rebuilds the previous version, verifies it and restarts only after all steps succeed.
   A failed recovery or stale SHA requires operator review. Keep writes paused, reconcile
   any accepted changes, and verify the actual serving SHA, dependency files and settings
   before retrying. A failed recovery does not certify continued availability.

## Check the intended release mode manually

Run these read-only checks from the web checkout against the reviewed candidate. Set
`CANDIDATE_URL` to its origin and `REVIEWED_SHA` to the Git SHA baked into the build.
Set `PUBLIC_MINIMUM` to the approved floor for **visible** Arizona listings. Health reports
the snapshot count after file and editorial holds. Reconcile it with the rendered
count as a separate check since additional visibility rules can still apply.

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

For manual checks, export the expected mode **in the process running the smoke script**.
The plain Node command does not load Next.js environment files.
An explicit `SMOKE_EXPECTED_DIRECTORY_MODE` wins
over an exported `DIRECTORY_SOURCE`. Without either variable, the script keeps the legacy
checks and cannot certify the backend. Never infer the promotion target from the health
response. Omit `SMOKE_SKIP_PUBLIC_DOMAINS` for the normal cross-domain release check.

- `local` requires a writable directory and passing required PostgreSQL and write capability
  probes. It also requires the account service to be configured and responsive.
  A healthy read-only export fails this gate.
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
Reconcile holds and corrections and compare slugs. Use a **distinct reviewed commit** for
the transition. Select `DIRECTORY_SOURCE=local` and `SMOKE_EXPECTED_DIRECTORY_MODE=local`
with the approved count for private PostgreSQL. Unset the source only on a reviewed return
to hosting and set the expected mode to `database`. Check that the exact serving SHA, mode,
public origins, both languages and write controls agree before accepting submissions.

**Keep the previous snapshot usable.** The saved record restores only the source, mode and
minimum. A retained `DIRECTORY_SNAPSHOT_PATH` does not activate file reads in local mode.
Keep the stable private path and a current, reviewed file available to the previous build
throughout the rollback window. Keep any other required paths and credentials available
under that site's identity. Test the previous build with its saved selectors and the intended
shared configuration before changing traffic. Repeat after a file replacement or withdrawal.
A lower count needs a new reviewed minimum and build. Never republish a withdrawn listing
to pass a count check.

Keep a protected copy of the complete recovery build, release record, runtime and private
configuration. Production prunes old releases, and development rebuilds in its checkout.
Check what is actually available before every promotion and commission a replacement
standby before expiry or pruning. If a switch fails, freeze and reconcile new writes before
reopening any writable source. Use the protected recovery procedure and retest the chosen
mode. Retire the file path only after the last release depending on it has been retired.
