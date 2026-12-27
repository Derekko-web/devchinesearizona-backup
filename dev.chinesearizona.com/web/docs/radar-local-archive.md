# Local Arizona news archive

Run the commands below from `dev.chinesearizona.com/web`. They use local files only. A static news archive needs neither a database connection nor an active AI worker. Leave scheduled publishing off when maintaining this archive without a provider account. File storage alone does not stop a scheduled worker from fetching feeds or invoking its configured model.

To test one manually written bilingual story in isolation, use [private Arizona editorial staging](radar-manual-staging.md).

## Prepare a reviewed export

1. Identify the Arizona private worker mirror. Its usual location is `$CHINESEARIZONA_RUNTIME_DATA_ROOT/data/radar-runtime/store.json`, unless `RADAR_STORE_PATH_ARIZONA` or `RADAR_STORE_PATH` overrides it. Keep this file outside the repository and the public web root. The generated editorial article list is separate.
2. Confirm that this is an Arizona mirror and reconcile removals with the last known publication record. Older mirrors may omit later withdrawals. An untagged worker store cannot establish its own city or authority. If the mirror is untrusted, do not publish it.
3. Set `MIRROR` to its absolute path and `ARCHIVE` to a new absolute filename in a private runtime directory, readable by the application user. Run as that user.

```sh
node scripts/arizona_radar/export_public.cjs export "$MIRROR" "$ARCHIVE"
node scripts/arizona_radar/export_public.cjs verify "$ARCHIVE"
```

The export reports published and excluded counts, newest publication date and SHA-256. Check the totals and review exclusions before switching files. The utility rejects empty exports, duplicate IDs or slugs, unsafe links and malformed records. Drafts, future articles, invalid dates, missing images, internal signals and moderated items are excluded. A new file is created with permissions 0600 after validation. Existing files are never overwritten. Both the app and the verifier reject unexpected fields and files over 64 MiB.

The digest detects accidental changes when compared against a trusted copy. It does not authenticate the source. Store the digest separately and verify it again after transfer.

## Select file storage

Use these environment settings through the existing release process. Use a distinct private worker path even if that worker stays off.

```sh
export RADAR_STORAGE_MODE=file
export RADAR_STORE_PATH_ARIZONA="$MIRROR"
export RADAR_PUBLIC_STORE_PATH_ARIZONA="$ARCHIVE"
```

- Set `RADAR_STORAGE_MODE=file` for the web process and for any worker separately. The application and normal Radar worker also use files when `DIRECTORY_SOURCE=snapshot` is set, even with database credentials present.
- With an explicit public file, changing a private worker record has no effect on the archive. For corrections and withdrawals, generate a reviewed replacement, verify it, then switch the public path through the release process. For rollback, use the previous verified file only after checking that it omits withdrawn content.
- Without the public path, file mode reads eligible published stories from the private worker file. Use this arrangement for an active file-backed editorial workflow. Never point a worker at a public export. Keep admin and worker storage separate from the public export.
- This switch covers Radar. Independently generated editorial files, other cities, directory data, authentication and translation have their own sources. The database backfill utility is a separate write operation and is unnecessary here.

## Check the result

Check `/news`, `/zh/news`, the archive and corresponding detail URLs. Confirm a known withdrawn story is absent, a published story retains its sources and both languages, and dates older than 30 days are presented as archived. A missing or invalid selected public file does not activate a private mirror or database fallback. Independent editorial pages remain available. Unknown details show a temporary failure with indexing disabled during an outage.

In database mode the public feed requests only published card fields, first 32 rows and then up to 256 per batch, with a total limit of 1,000. Detail pages request one published slug. The per-process cache shares concurrent requests for ten minutes. Admin moderation clears the cache after writes. External edits can take ten minutes to appear. A failed query pauses retries for 30 seconds and logs a warning without story or provider data. Full operational snapshots remain confined to worker and administrative reads.

An expired editor login still needs a fresh authorization before a worker can run. The cron wrapper reports an actual lock conflict as a skip and forwards worker failures to the scheduler.
