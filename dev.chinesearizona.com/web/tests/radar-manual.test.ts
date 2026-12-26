import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as directory from '@/lib/directory';
import { ArticleDetailPageView } from '@/views/news-pages';
import base from './fixtures/arizona-editorial/base.json';
import submission from './fixtures/arizona-editorial/submission.json';

const fixture = 'tests/fixtures/arizona-editorial';
const sha = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const json = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
let temp: string;
let archive: string;
let story: string;
let stage: string;
let preview: string;

beforeEach(() => {
  temp = fs.mkdtempSync(path.join(os.tmpdir(), 'az-review-'));
  [archive, story, stage, preview] = ['base', 'submission', 'stage', 'preview'].map((file) => path.join(temp, file + '.json'));
  fs.copyFileSync(path.join(fixture, 'base.json'), archive);
  fs.copyFileSync(path.join(fixture, 'submission.json'), story);
});

afterEach(() => {
  fs.rmSync(temp, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function run(command: 'stage' | 'verify' | 'preview', env: Record<string, string> = {}) {
  const args = [command, archive, story, stage];
  if (command === 'preview') args.push(preview);
  const result = spawnSync(process.execPath, [
    '--import', path.resolve(fixture, 'offline.mjs'), 'scripts/arizona_radar/stage_manual.cjs', ...args,
  ], { env: { NODE_ENV: 'test', ...env }, encoding: 'utf8', timeout: 5000 });
  expect(result.status, result.stderr).not.toBe(86);
  expect(result.stdout + result.stderr).not.toMatch(/private-|example\.org|synthetic/i);
  return result;
}

function ok(command: 'stage' | 'verify' | 'preview') {
  const result = run(command);
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}

describe('manual Arizona staging', () => {
  it('keeps evidence private, verifies provenance and renders both locales without translation or network', async () => {
    const first = ok('stage');
    expect(first).toMatchObject({ published: false, articles: 2, stageSha256: sha(stage) });
    expect(fs.statSync(stage).mode & 0o777).toBe(0o600);
    expect(json(stage)).toMatchObject({
      kind: 'private-arizona-editorial-stage', baseSha256: sha(archive), submissionSha256: sha(story),
      review: submission.review, media: submission.media, sources: submission.sources,
    });
    expect(json(stage)).not.toHaveProperty('articles');
    expect(ok('verify')).toEqual({ ...first, command: 'verify' });
    expect(fs.existsSync(preview)).toBe(false);
    expect(ok('preview')).toEqual({ ...first, command: 'preview' });
    expect(sha(preview)).toBe(first.candidateSha256);
    expect(fs.statSync(preview).mode & 0o777).toBe(0o600);
    expect(fs.readFileSync(preview, 'utf8')).not.toMatch(/private-|reviewerRef|evidenceRef|submissionSha256|rights/);
    const [legacy, added] = json(preview).articles;
    expect(legacy).toEqual(base.articles[0]);
    expect(added).toMatchObject({
      title: submission.title, body: submission.body, sourceUrl: submission.sources[0].url,
      publishedAt: submission.publishedAt, updatedAt: submission.publishedAt, lastCheckedAt: submission.review.reviewedAt,
      aiGeneratedSummary: false, sourcePolicy: 'summary_link',
    });
    vi.stubEnv('RADAR_STORAGE_MODE', 'file');
    vi.stubEnv('RADAR_PUBLIC_STORE_PATH_ARIZONA', preview);
    vi.spyOn(directory, 'getDirectoryCategories').mockResolvedValue([]);
    const network = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', network);
    for (const locale of ['en', 'zh'] as const) {
      const html = renderToStaticMarkup((await ArticleDetailPageView({ locale, slug: added.slug }))!);
      expect(html).toContain(submission.title[locale]);
      expect(html).toContain(submission.body[0][locale]);
      expect(html).toContain(submission.sources[0].label[locale]);
      expect(html).toContain(submission.sources[0].url);
      expect(html).toContain(submission.media.credit);
      expect(html).toContain(locale === 'en' ? 'Archived story.' : '這是存檔報導。');
      expect(html).not.toContain('private-');
    }
    expect(network).not.toHaveBeenCalled();
  });

  it('never overwrites the stage, preview or either input and leaves no temporary files', () => {
    const inputs = [sha(archive), sha(story)];
    const first = ok('stage');
    ok('preview');
    expect(run('stage').status).toBe(1);
    expect(run('preview').status).toBe(1);
    expect([sha(stage), sha(preview)]).toEqual([first.stageSha256, first.candidateSha256]);
    const originalStage = stage;
    stage = archive;
    expect(run('stage').status).toBe(1);
    stage = originalStage;
    preview = story;
    expect(run('preview').status).toBe(1);
    expect([sha(archive), sha(story)]).toEqual(inputs);
    expect(fs.readdirSync(temp).sort()).toEqual(['base.json', 'preview.json', 'stage.json', 'submission.json']);
  });

  it.each(['stage', 'submission', 'base'])('refuses a preview after changing the %s', (file) => {
    ok('stage');
    const target = path.join(temp, file + '.json');
    const changed = json(target);
    if (file === 'stage') changed.snapshot.articles[1].title.en = 'Edited after review';
    else if (file === 'submission') changed.review.reviewerRef = 'Another reviewer';
    else changed.articles[0].slug = 'changed-base';
    fs.writeFileSync(target, JSON.stringify(changed));
    expect(run('verify').status).toBe(1);
    expect(run('preview').status).toBe(1);
    expect(fs.existsSync(preview)).toBe(false);
  });

  it('rejects unsafe locations, symlinks, oversized files, malformed JSON and invalid archives', () => {
    fs.chmodSync(temp, 0o755);
    expect(run('stage').status).toBe(1);
    fs.chmodSync(temp, 0o700);
    expect(run('stage', { RADAR_PUBLIC_STORE_PATH_ARIZONA: stage }).status).toBe(1);
    expect(run('stage', { CHINESEARIZONA_RUNTIME_DATA_ROOT: temp }).status).toBe(1);
    fs.unlinkSync(story);
    fs.symlinkSync(path.resolve(fixture, 'submission.json'), story);
    expect(run('stage').status).toBe(1);
    fs.unlinkSync(story);
    fs.writeFileSync(story, JSON.stringify(submission) + ' '.repeat(256 * 1024));
    expect(run('stage').status).toBe(1);
    fs.writeFileSync(story, '{"private-editor-test":');
    expect(run('stage').status).toBe(1);
    fs.writeFileSync(story, JSON.stringify(submission));
    fs.writeFileSync(archive, JSON.stringify({ ...base, candidates: [] }));
    expect(run('stage').status).toBe(1);
    expect(fs.existsSync(stage)).toBe(false);
  });

  const original = submission.sources[0];
  const review = submission.review;
  const media = submission.media;
  const legacy = base.articles[0];
  const future = '2999-02-14T19:00:00.000Z';
  const invalid = [
    { site: 'austin' }, { lane: 'social' }, { aiGeneratedSummary: true }, { isPublished: true },
    { title: { en: 'English only' } }, { excerpt: { en: 'Test', zh: 'Test' } },
    { body: [] }, { body: [{ en: 'Translation 語', zh: '有中文' }] },
    { sources: [] }, { sources: [original, original] }, { sources: [{ ...original, type: 'social_signal' }] },
    ...['http://news.example.org/item', 'https://127.0.0.1/item', 'https://news.example.org/',
      'https://news.example.org/item?token=private-value', 'https://facebook.com/post',
    ].map((url) => ({ sources: [{ ...original, url }] })),
    { publishedAt: '2025-02-14T19:01:00.000Z' },
    { sources: [{ ...original, publishedAt: '2025-02-13T19:00:00.000Z' }] },
    { review: { ...review, reviewedAt: '2025-02-30T19:00:00.000Z' } },
    { review: { ...review, reviewedAt: '2025-02-14T18:00:00.000Z' } },
    { review: { ...review, reviewedAt: future } },
    { publishedAt: future, sources: [{ ...original, publishedAt: future }], review: { ...review, reviewedAt: future } },
    { review: { ...review, reviewerRef: '  ' } },
    ...Object.keys(review).filter((key) => key.endsWith('Checked') || key === 'humanWritten')
      .map((key) => ({ review: { ...review, [key]: false } })),
    { media: { ...media, rights: 'unknown' } }, { media: { ...media, evidenceRef: '' } },
    { media: { ...media, credit: '' } }, { media: { ...media, url: 'https://images.example.org/placeholder.jpg' } },
    { media: { ...media, url: 'https://images.example.org/page.html' } },
    { slug: legacy.slug }, { title: legacy.title }, { body: legacy.body },
    { sources: [{ ...original, url: legacy.sourceUrl }] },
  ];
  it.each(invalid.map((patch, i) => [i, patch] as const))('rejects invalid submission %i before creating files', (_, patch) => {
    fs.writeFileSync(story, JSON.stringify({ ...submission, ...patch }));
    expect(run('stage').status).toBe(1);
    expect(fs.existsSync(stage)).toBe(false);
  });
});
