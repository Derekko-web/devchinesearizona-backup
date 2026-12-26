# Chinese Arizona Web Application

Maintained by **Derek Ko**.

The web application for a bilingual community directory and multi-city content
platform. It includes business listings and claims, account flows, moderation,
advertising features, and automated directory and article ingestion.
The interface uses Next.js and React; background ingestion tools use Node.js
and Python.

For an Arizona installation without a hosted plan, see [Local PostgreSQL and accounts](docs/local-directory.md).
The [public export](docs/directory-export.md) provides temporary read-only service during a database outage.
[Staff alerts](docs/notification-delivery.md) and real account email each require their own delivery test.

## Local development

```sh
npm ci
npm run dev
```

Configure the environment values required by the features you want to run.
See the deployment and data-pipeline documentation below for runtime details.

## Verification

```sh
npm run verify
```

This runs linting, tests with coverage, and the production build. Browser checks
run separately with `npm run e2e`. For the signed-out form checks, build and run the
isolated browser suite with the same test-only configuration as the Playwright job.

```sh
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3000
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=local-browser-test
export AUTH_EMAIL_DELIVERY=enabled AUTH_GOOGLE_LOGIN=enabled
npm run build && npm run e2e
```

Run this in a separate shell with no live service credentials. The loopback key is
a test label. The browser checks must never submit to an outside account service.

## Build dependencies

Fonts are bundled from Fontsource, including the Traditional Chinese subsets;
the production build does not fetch Google Fonts.

The Next ESLint plugin uses a scoped `tinyglobby` alias for directory discovery
to avoid the unpatched `braces` dependency. Its root-directory behavior is covered
by `tests/next-eslint-root-dirs.test.ts`. React Hooks linting remains pinned to
7.0.1 to preserve the existing rule set during the security update. Revisit these
overrides when upgrading the lint configuration.

## Business leads (inquiries and click counts)

Listings in real estate, legal and finance (including insurance), medical
(including dental), education, and home services show a short "Ask a question /
Request a quote / 詢價" form. Every main-site listing counts Call, Website, and
Directions clicks, once per visitor per button per day. Owners see their monthly
counts in `/dashboard`; staff see counts per listing and recent inquiries in
`/admin`. Tables: `business_inquiries` and `business_contact_clicks`
(`supabase/migrations/20261125_setup_business_leads.sql`).

Inquiries are saved even when email is off. Staff can review saved forms at
`/admin/inbox` and claims at `/admin`. Optional alerts use a configured SMTP
relay or the existing Resend integration. See [Notification delivery and local
tests](docs/notification-delivery.md) for server settings and a loopback-only check.

Leads are free. Never bill per inquiry or per closed deal: for real estate and
mortgage that is required by RESPA section 8, so sponsors there pay flat
advertising fees only.

## Arizona Radar Freshness

`/news` reads published Arizona Radar items from Supabase when service credentials are configured, with `data/radar-runtime/store.json` as the local mirror/fallback. The normal refresh path is `scripts/arizona_radar/cron_sync.sh`, which loads `dev.chinesearizona.com/web/.env.local` on the host and runs:

```bash
node scripts/arizona_radar/run.cjs run
```

The worker combines two source paths:

- configured RSS feeds from `src/data/radar-source-manifest.json` `feedUrl` entries, scanned across all unpaused sources
- Hermes-generated drafts from the rotating source batch

The RSS path is intentionally summary/link-only and avoids republishing source article text. To verify freshness after deploy, run the cron wrapper or wait for the host schedule, then check that `data/radar-runtime/store.json` has a recent run and that `/news` shows a new published radar item.

The production city radar jobs are scheduled through the protected `radar-hermes-worker@CITY.timer` systemd units installed by `ops/radar-hermes-egress/apply-runtime-deploy.sh`. The current weekly schedule is Arizona Monday 00:17 UTC, Austin Tuesday 01:23 UTC, Los Angeles Wednesday 02:29 UTC, and SF Bay Thursday 03:35 UTC.

## Runtime generated data

Tracked generated JSON files are repository fixtures. The dev VPS must keep mutable runtime/generated copies outside the Git checkout, under `/var/www/runtime-data/dev.chinesearizona.com/web`, so deploys can continue to require a clean `/var/www` working tree.

Deploy Dev migrates only these known generated files out of the checkout before deployment:

- `data/sites/austin/radar-runtime/store.json`
- `data/sites/los-angeles/radar-runtime/store.json`
- `data/sf-bay-radar-runtime/store.json`
- `data/article-ingest-staging/english-translation-cache.json`
- `data/article-ingest-staging/chinese-translation-cache.json`
- `src/data/generated-local-articles.json`

The PM2 process receives the corresponding external paths through `RADAR_STORE_PATH_AUSTIN`, `RADAR_STORE_PATH_LOS_ANGELES`, `SF_BAY_RADAR_STORE_PATH`, `ARTICLE_EN_TRANSLATION_CACHE_PATH`, `ARTICLE_ZH_TRANSLATION_CACHE_PATH`, and `GENERATED_LOCAL_ARTICLES_PATH`. Host cron jobs that generate these files should use the same environment variables instead of writing into `/var/www/dev.chinesearizona.com/web`.

## GitHub CI/CD settings

The `Dev CI` workflow exposes one stable required status check: `ci-required`.
Branch protection for `main` should require `ci-required` and should not require
older per-job checks such as `verify`, `playwright-e2e`, `Dev E2E`, or
path-scoped dependency jobs that may not run on every pull request.

Use GitHub Environments without required reviewers so the solo-project deploy
loop stays unattended:

- `dev`: restrict deployment branches to `main` or protected branches only. Keep
  the VPS deploy secrets here.
- `dev-runtime`: restrict deployment branches to `main` or protected branches
  only. Keep runtime-operator secrets such as
  `DEV_VPS_RUNTIME_EGRESS_USER` and `DEV_VPS_RUNTIME_EGRESS_SSH_KEY` here.
- `production`: the one environment with a required reviewer (Derek), so
  every production deploy waits for a click. Turn off "Prevent self-review" so
  the person who starts a run can approve it. Restrict deployment branches to
  `main`. Keep `PROD_VPS_HOST`, `PROD_VPS_PORT`, `PROD_VPS_USER`,
  `PROD_VPS_SSH_KEY` and `PROD_VPS_SSH_KNOWN_HOSTS` here, not in `dev`.

## Production deploys (chinesearizona.com)

Production deploys run only through the manual `Deploy Prod` workflow
(`.github/workflows/deploy-prod.yml`). It runs
`ops/deploy-prod/deploy-prod.sh` on the VPS. Nobody edits `/var/www` by hand.

**Deploy.** In GitHub, open Actions > Deploy Prod > Run workflow and leave
`action=deploy`. Enter the exact reviewed 40-character `sha` that passed Dev CI
and the deployment check on development. Confirm that the intended main revision,
release settings and fallback are ready before approving the run in the
`production` environment. A blank SHA follows the current dev target and can
select a different change. Follow the [directory release guide](docs/directory-export.md)
for the first activation, separate environment accounts, shared build lock,
retained read-only build and transfer to a different writable revision.

The workflow performs these checks.

1. refuses any SHA that is not on `main`, has no successful Dev CI run, or has
   not shipped to dev through Deploy Dev;
2. runs `npm run verify` on that SHA;
3. builds it in `/var/www/chinesearizona.com/releases/<sha>/` while the live
   site keeps serving. It waits for the VPS build lock that Deploy Dev also
   takes, so two builds never run at once;
4. points `current` at the new release, restarts `main-chinesearizona`, waits
   for `/api/health` to report the new SHA, and runs `smoke:dev` against
   `https://chinesearizona.com`;
5. if activation fails, tries to restore the former release with its saved
   settings and checks. Recovery can fail if the underlying service is down.

**Roll back.** Pause writes and workers. Use Deploy Prod with `action=rollback`
and the intended retained SHA. An empty target selects the previous release or
an interrupted recovery. The workflow restores saved settings and checks the
retained build before activation. Verify the serving SHA, directory mode,
listing count, contact behavior and data continuity before resuming writes.
The last three deployments plus the linked releases are normally retained.

**Interrupted recovery.** A changed `current` link alone cannot prove that the
app is serving. If rollback stops during activation, keep writes paused, diagnose
the failure and fix the underlying dependency. Retry the same protected
`action=rollback`. A private `shared/.pending-rollback` record identifies the
original release and intended target. The workflow rechecks the target before
restarting it, also when `current` already points there. It clears the record
after the public checks and PM2 save. A failed new deployment never becomes
the previous known release through automatic recovery.

If the original recovery build is unusable, prepare a separate reviewed
snapshot release with a fresh SHA and approved export through the normal
dev and production gates. During a pending recovery only this read-only
replacement can supersede the target. It never automatically switches back to
the failed build. Requalify a separate fallback before the next deployment.
Stop on an invalid record or inconsistent links. Inspect the protected run
and restore trusted records through the approved recovery process.

**Layout on the VPS** (`/var/www/chinesearizona.com`):

- `releases/<sha>/`: a built copy of `dev.chinesearizona.com/web`, extracted
  with `git archive` from the `/var/www` repository. Dev's working tree is never
  checked out or changed.
- `releases/legacy-20260517`: a link to `app/`, the hand-copied app that ran
  before this pipeline. The first deploy creates it and leaves `app/` in place
  as the first rollback target.
- `shared/.env.local` holds private production settings and is linked into
  every release. The first deploy copies it from `app/.env.local`. Retain
  the approved snapshot path and compatible dependencies during transfers.
- `shared/main-ecosystem.config.cjs`: the pm2 config from the live release
  (tracked as `chinesearizona.com/main-ecosystem.config.cjs`). The PM2 config
  leaves `RADAR_STORAGE_MODE` unset. Follow the [local archive guide](docs/radar-local-archive.md)
  for a file-backed Arizona archive when hosted news is unavailable.
- `current`, `previous`: links to the live release and the rollback target.
- Runtime data lives in `/var/www/runtime-data/chinesearizona.com/web`. It is
  seeded from repo fixtures only when a file is missing and is never copied from
  dev.

**Logs.** Each run's output is in the Deploy Prod run in GitHub Actions. App
logs are in `~/.pm2/logs/main-chinesearizona-*.log` on the VPS.
