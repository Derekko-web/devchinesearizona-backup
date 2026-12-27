# Stage a manually written Arizona story

This offline option for #386 adds one bilingual editorial summary to a **private copy** of a verified Arizona archive. It reads local JSON and produces files for review. It has no feed, model, delivery service, scheduler, approval action or publish command. It leaves existing files and dates alone.

## Editorial review

Use [the synthetic submission](../tests/fixtures/arizona-editorial/submission.json) as a field reference. Start a fresh record with the review flags set to false. Do not reuse the fixture as evidence. A human editor must check the following before changing any flag to true.

- Write an original, locally relevant Arizona summary in English and Chinese. Check both versions of the title, excerpt, every paragraph and each source label. Keep the English text in Latin script so it can render without triggering automatic translation. Choose a new slug that also avoids the independent editorial archive.
- Read each dated original and verify the facts and dates. Use a canonical HTTPS link to the specific notice or report. Omit social posts, tracking, credentials, query strings and homepages. Put the primary source first. Supported types are `official_data`, `airport_newsroom`, `corporate_newsroom` and `local_media`.
- Use the primary original's verified publication timestamp for `publishedAt`. Keep older supporting sources at their own dates. Use UTC in the form `2025-02-14T19:00:00.000Z` only when the exact instant is known. Never substitute a review, import, refresh or event time. If timing is unclear, hold the story. The summary's `updatedAt` equals its original date. Only its `lastCheckedAt` records the actual human review time.
- Confirm the image renders and that display, linking and credit are permitted. Supply a stable direct JPEG, PNG, WebP or AVIF URL, a public credit and a private rights record reference. Set `rights` to `owned`, `licensed` or `public_domain`. Hold images with unclear or expired permission.
- Record the responsible editor's private `reviewerRef` and actual `reviewedAt`. Attest to human authorship, both languages, Arizona relevance, original sources and dates, and image usability and rights. Retain supporting records separately.

The tool checks structure, dates and attestations offline. It cannot authenticate a reviewer, establish a real-world publication date, inspect a remote image or confirm a license. Reconcile withdrawals against a trusted current archive before every rehearsal. Compare digests with independently retained records. A digest alone cannot establish provenance.

## Isolated review

Run from `dev.chinesearizona.com/web` on a local Unix workstation. Use a new directory owned by the reviewer with mode 0700 outside the checkout, web root, runtime and configured Radar directories. Set `BASE` to a verified [public export](radar-local-archive.md) and `STORY` to the signed-off submission. The size limits are 64 MiB for the public archive and 256 KiB for the submission. For a synthetic rehearsal only, set both variables to the corresponding files in [the fixtures directory](../tests/fixtures/arizona-editorial).

```sh
set -eu
umask 077
D=$(mktemp -d)
cp "$BASE" "$D/base.json"
cp "$STORY" "$D/story.json"
node scripts/arizona_radar/export_public.cjs verify "$D/base.json"
node scripts/arizona_radar/stage_manual.cjs stage "$D/base.json" "$D/story.json" "$D/review.json"
node scripts/arizona_radar/stage_manual.cjs verify "$D/base.json" "$D/story.json" "$D/review.json"
```

Keep `review.json` private. It binds both input files by SHA-256 and contains the review, source and rights records alongside a proposed projection. The public archive reader rejects this envelope. Changed inputs or a changed envelope fail verification. After an edit obtain a fresh review and use new files.

For a local UI test, `preview` repeats verification before extracting only the public fields to a new 0600 candidate. Compare `candidateSha256` with the public verifier's `sha256`. The public verifier counts eligible rows in the file. It does not publish them.

```sh
node scripts/arizona_radar/stage_manual.cjs preview "$D/base.json" "$D/story.json" "$D/review.json" "$D/preview.json"
node scripts/arizona_radar/export_public.cjs verify "$D/preview.json"
```

Use the candidate only in a disposable local test process with `RADAR_STORAGE_MODE=file` and `RADAR_PUBLIC_STORE_PATH_ARIZONA` set to its absolute path. Keep outbound requests blocked, including browser image requests. Check both detail pages, source links, image credit, original dates and archive labels. Keep production settings unchanged. Discard the disposable copies after review.

## Synthetic evidence

The Node 20 rehearsal used [one archived fixture](../tests/fixtures/arizona-editorial/base.json) and [one submission](../tests/fixtures/arizona-editorial/submission.json). The stage and preview were each mode 0600. The public verifier rejected the private stage and accepted two rows in the preview with newest date `2025-02-14T19:00:00.000Z` and SHA-256 `a9e84150957df6649e4a58bcf2236bfcad287c2205410961392f25fe247e0d4f`. No article was published.

The following tests exercise offline staging, altered files, rejected submissions, no overwrites, and the English and Chinese server-rendered detail pages. They use synthetic data and require no delivery credentials.

```sh
node node_modules/vitest/vitest.mjs run tests/radar-manual.test.ts tests/radar-public.test.ts tests/arizona-radar.test.ts tests/radar-ui.test.tsx
```
