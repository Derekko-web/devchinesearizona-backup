# Recover an interrupted development deployment

Follow [first use and recovery](directory-export.md#first-use-and-recovery) before a merge that may deploy. A development build replaces files in place. Reserve a maintenance window, pause all writers (including weekly ingest, translation, radar and editorial jobs) and hold competing deployments. Confirm the previous checkout, dependencies, private settings, data and build can be restored from a protected independent backup. If the previous hosted service is down, rollback cannot guarantee availability.

## Preserve all eight generated files

Before the first attempt and any manual reconciliation, have the authorized operator inventory these paths under **both** `/var/www/dev.chinesearizona.com/web` and `/var/www/runtime-data/dev.chinesearizona.com/web`.

```text
data/sites/austin/radar-runtime/store.json
data/sites/los-angeles/radar-runtime/store.json
data/sf-bay-radar-runtime/store.json
data/article-ingest-staging/english-translation-cache.json
data/article-ingest-staging/chinese-translation-cache.json
data/article-ingest-staging/sync-manifest.json
src/data/generated-local-articles.json
src/data/generated-imported-articles.json
```

1. Save each working file, matching runtime file and committed version separately in a private backup outside the checkout and document root. Record absences, paths, timestamps, ownership, modes and SHA-256 digests. From `/var/www`, redirect `git show "HEAD:dev.chinesearizona.com/web/$relative"` to the protected backup for each committed version. Preserve any staged version separately. Keep content out of logs, issues and Git. Verify each saved copy and rehearse restoration before changing a file.
2. Compare working and runtime bytes with `cmp -s`. Review the differences from HEAD, the candidate fixtures and the files actually used by the serving app. Reconcile article identity, timestamps, media, translations and source history with the editorial owner. Treat imported articles and the sync manifest as a pair. The current reader in `src/lib/content.ts` uses the checkout for imported articles. Weekly ingest also writes this pair there. Their external copies preserve data but do **not** keep those articles visible. Stop if the candidate would remove content without approval. Arrange any necessary editorial publication separately.
3. A fresh transition to a different SHA can preserve unstaged, tracked, regular files with unchanged mode. For every changed allowlisted file, require valid JSON of the expected shape and either byte-for-byte agreement with the runtime copy or a missing runtime copy with a nonempty source. The workflow checks the entire changed set, seeds missing copies without replacement, verifies each copy and only then resets those changed paths. A clean fixture cannot replace a different existing runtime file. Missing runtime files can also be initialized from the candidate on checkout.
4. If copies differ, even empty versus populated, keep both. Do not prefer the newest timestamp, reset the tree, rerun ingest or replace the runtime file to force a deploy. Obtain explicit approval of the reconciled contents and restore each affected path through the authorized data recovery process. Recheck all eight copies, including any files seeded before an interruption. Resolve staged, deleted, untracked, linked, malformed or unrelated changes separately. Retries with a pending activation and rechecks of a serving SHA require a clean checkout.

## Retry the original reviewed deployment

- Preserve the runtime directory's `directory-releases/` including the hidden `.dev-activation` marker and per-SHA settings records. Keep the approved environment and candidate data unchanged. Compare the verified workflow target, `git rev-parse HEAD` and the full `gitSha` from the development app at `http://127.0.0.1:3002/api/health`. A 503 may identify the process during an outage. It cannot establish readiness.
- With no pending marker, HEAD must match the serving release. A release predating `scripts/directory/release-settings.mjs` can be recognized by its committed tree and absence of a settings record. A release containing the selector needs its original record. An unchanged SHA permits a recheck only. New settings require a new reviewed SHA.
- With a pending marker, verify the previous and target SHAs and the private settings records against the backup and deployment history. Use **Deploy Dev** with the same full, verified main target SHA. A `building` retry rebuilds only while the previous release still serves. An `activating` retry checks the recorded candidate, reloads only if the old version is serving and repeats smoke before PM2 save. A `restoring` or `rollback` retry completes recovery first and intentionally exits with a failed deployment. Verify recovery before requesting the candidate again.
- If evidence is missing or inconsistent, stop. Never fabricate a record, remove the marker or force a checkout. Keep writers paused and arrange supervised restoration from the approved backup. Recheck health, both languages, article coverage, directory mode, count and account availability before reopening access.

For separate PM2 homes follow [independent city checks](independent-city-checks.md#separate-pm2-homes). In public scope the workflow warns and refuses to run an incompatible legacy collector. Ensure a compatible, authorized collector still checks public production and development. Keep older scheduled collectors paused. A successful development smoke alone does not check production.
