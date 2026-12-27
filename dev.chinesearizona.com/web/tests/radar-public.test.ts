import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getArticleBySlugAsync,
  getBusinessReviews,
  getCurrentArticlesAsync,
  getRelatedBusinesses,
} from '@/lib/content';
import * as directory from '@/lib/directory';
import { isNewsFresh } from '@/lib/news-freshness';
import { articleMetadata } from '@/lib/page-metadata/community';
import {
  getRadarArticleBySlugAsync,
  getRadarArticlesAsync,
  unpublishRadarArticleAsync,
} from '@/lib/radar';
import { clearPublicRadarCache, RadarUnavailableError } from '@/lib/radar-public-cache';
import { siteProfiles } from '@/lib/site-config';
import type { Business } from '@/lib/types';

const require = createRequire(import.meta.url);
const { shouldUseSupabaseStore } = require('../scripts/arizona_radar/storage.cjs');
const now = Date.parse('2026-12-25T12:00:00Z');
const published = '2026-12-24T12:00:00.000Z';
const title = { en: 'Local update', zh: '地方新聞' };
const row = {
  id: 'story-1', slug: 'test-local-update', lane: 'community',
  title_en: title.en, title_zh: title.zh,
  excerpt_en: 'Summary', excerpt_zh: '摘要',
  hero_image: 'https://news.example.org/photo.jpg',
  category: 'news', freshness_tier: 'weekly', source_policy: 'summary_link',
  source_name: 'News', published_at: published, is_published: true, updated_at: published,
};
const article = {
  id: row.id, slug: row.slug, lane: row.lane, candidateId: 'private-candidate',
  title: { ...title, notes: 'private' }, excerpt: title,
  body: [{ en: 'Story', zh: '內文', internal: 'private' }],
  heroImage: row.hero_image, category: row.category, freshnessTier: row.freshness_tier,
  sourceType: 'local_media', sourcePolicy: row.source_policy, sourceName: row.source_name,
  sourceUrl: 'https://news.example.org/article',
  sourceLinks: [{ label: title, source: 'News', url: 'https://news.example.org/source', notes: 'private' }],
  publishedAt: published, isPublished: true, internal: 'private',
};
const mirror = {
  version: 1, jobControl: { paused: true }, runs: [{ errorMessage: 'private' }],
  candidates: [{ id: 'blocked', moderationState: 'blocked' }],
  articles: [
    article,
    { ...article, slug: 'hidden', candidateId: 'blocked' },
    { ...article, slug: 'inactive', isPublished: false },
    { ...article, slug: 'malformed', isPublished: 'false' },
    { ...article, slug: 'future', publishedAt: '2099-01-01' },
    { ...article, slug: 'invalid', publishedAt: 'invalid' },
    { ...article, slug: 'internal', sourcePolicy: 'signal_only' },
  ],
};

let temp: string;
let store: string;
let snapshot: string;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  temp = fs.mkdtempSync(path.join(os.tmpdir(), 'public-radar-'));
  store = path.join(temp, 'private.json');
  snapshot = path.join(temp, 'public.json');
  vi.stubEnv('DIRECTORY_SOURCE', '');
  vi.stubEnv('RADAR_PUBLIC_STORE_PATH_ARIZONA', '');
  vi.stubEnv('RADAR_STORE_PATH_ARIZONA', store);
  vi.stubEnv('RADAR_STORAGE_MODE', 'supabase');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.invalid');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test-public');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  // The Supabase client checks for a WebSocket constructor on Node 20 even
  // though the REST requests below never open a realtime connection.
  if (!globalThis.WebSocket) vi.stubGlobal('WebSocket', class {});
  clearPublicRadarCache();
});

afterEach(() => {
  clearPublicRadarCache();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
  fs.rmSync(temp, { recursive: true, force: true });
});

function query(index: number) {
  const [input, init] = fetchMock.mock.calls[index]!;
  const url = new URL(String(input));
  expect(url.pathname).toBe('/rest/v1/radar_articles');
  expect(new Headers(init?.headers).get('apikey')).toBe('test-public');
  expect(url.searchParams.get('is_published')).toBe('eq.true');
  expect(url.searchParams.get('published_at')).toMatch(/^lte\./);
  return url.searchParams;
}

describe('public news reads', () => {
  it('coalesces card queries, keeps both languages and fetches bodies only by slug', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([
      row,
      { ...row, slug: 'hidden', is_published: false },
      { ...row, slug: 'future', published_at: '2099-01-01' },
      { ...row, slug: 'broken', hero_image: '/logo.svg' },
    ])).mockResolvedValueOnce(Response.json([{
      ...row, body_en: 'Story', body_zh: '內文', source_url: article.sourceUrl,
    }]));
    const [items, latest] = await Promise.all([getRadarArticlesAsync(), getCurrentArticlesAsync(1)]);
    expect(items.map((item) => item.title)).toEqual([title]);
    expect(latest[0]?.slug).toBe(row.slug);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const list = query(0);
    expect(list.get('limit')).toBe('32');
    expect(list.get('select')).not.toMatch(/\*|candidate|body_|source_links|source_url/);
    expect(list.get('select')).toContain('title_zh');
    const [detail, again] = await Promise.all([getArticleBySlugAsync(row.slug), getArticleBySlugAsync(row.slug)]);
    expect(detail).toEqual(again);
    expect(detail?.body).toEqual([{ en: 'Story', zh: '內文' }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const detailQuery = query(1);
    expect(detailQuery.get('slug')).toBe(`eq.${row.slug}`);
    expect(detailQuery.get('limit')).toBe('1');
    expect(detailQuery.get('select')).toContain('body_zh');
    expect(detailQuery.get('select')).not.toContain('candidate_id');
    expect(fs.existsSync(store)).toBe(false);
  });

  it('loads additional pages only when needed and caps total rows', async () => {
    fetchMock.mockImplementation(async (input) => {
      const params = new URL(String(input)).searchParams;
      const offset = Number(params.get('offset'));
      return Response.json(Array.from({ length: Number(params.get('limit')) }, (_, index) => ({
        ...row, slug: `story-${offset + index}`,
      })));
    });
    expect(await getRadarArticlesAsync({ limit: 6 })).toHaveLength(6);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await getRadarArticlesAsync()).toHaveLength(1000);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(query(4).get('offset')).toBe('800');
    expect(query(4).get('limit')).toBe('200');
    vi.setSystemTime(now + 601_000);
    await getRadarArticlesAsync({ limit: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('does not revive the private mirror on an outage and backs off before retrying', async () => {
    fs.writeFileSync(store, JSON.stringify(mirror));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'private' }, { status: 403 }));
    expect(await getRadarArticlesAsync()).toEqual([]);
    await expect(getRadarArticleBySlugAsync(row.slug)).rejects.toBeInstanceOf(RadarUnavailableError);
    expect((await articleMetadata('zh', row.slug))?.robots).toEqual({ index: false });
    expect(warning).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warning.mock.calls)).not.toContain('private');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(now + 31_000);
    fetchMock.mockResolvedValueOnce(Response.json([]));
    expect(await getRadarArticleBySlugAsync(row.slug)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('forgets both the feed and the detail immediately on unpublish', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([row])).mockResolvedValueOnce(Response.json([row]))
      .mockResolvedValueOnce(Response.json({ candidate_id: null }))
      .mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json([]));
    expect(await getRadarArticlesAsync()).toHaveLength(1);
    expect(await getRadarArticleBySlugAsync(row.slug)).toBeDefined();
    await unpublishRadarArticleAsync(row.id);
    expect(fetchMock.mock.calls[2]?.[1]?.method).toBe('PATCH');
    expect(await getRadarArticlesAsync()).toEqual([]);
    expect(await getRadarArticleBySlugAsync(row.slug)).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});

function transfer(...args: string[]) {
  return spawnSync(process.execPath, ['scripts/arizona_radar/export_public.cjs', ...args], { encoding: 'utf8' });
}

describe('file-backed public news', () => {
  it('uses the local file even with credentials configured and notices removals', async () => {
    vi.stubEnv('RADAR_STORAGE_MODE', 'file');
    expect(shouldUseSupabaseStore()).toBe(false);
    fs.writeFileSync(store, JSON.stringify(mirror));
    expect((await getRadarArticlesAsync()).map((entry) => entry.slug)).toEqual([row.slug]);
    expect(await getRadarArticleBySlugAsync('inactive')).toBeUndefined();
    fs.writeFileSync(store, JSON.stringify({ ...mirror, articles: [] }));
    expect(await getRadarArticleBySlugAsync(row.slug)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exports only reviewed public fields, never overwrites and independently verifies the result', async () => {
    fs.writeFileSync(store, JSON.stringify(mirror));
    const exported = transfer('export', store, snapshot);
    expect(exported.status, exported.stderr).toBe(0);
    expect(JSON.parse(exported.stdout)).toMatchObject({ published: 1, excluded: 6, newest: published });
    expect(fs.statSync(snapshot).mode & 0o777).toBe(0o600);
    const json = fs.readFileSync(snapshot, 'utf8');
    expect(json).not.toMatch(/private|jobControl|runs|candidates|candidateId|hidden|inactive|malformed/);
    expect(transfer('verify', snapshot).status).toBe(0);
    expect(transfer('export', store, snapshot).status).not.toBe(0);
    expect(transfer('export', store, store).status).not.toBe(0);
    expect(fs.readFileSync(store, 'utf8')).toBe(JSON.stringify(mirror));
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(shouldUseSupabaseStore()).toBe(false);
    vi.stubEnv('RADAR_PUBLIC_STORE_PATH_ARIZONA', snapshot);
    expect((await getArticleBySlugAsync(row.slug))?.body[0]?.zh).toEqual('內文');
    expect(await getRadarArticleBySlugAsync(row.slug, { site: siteProfiles.austin })).toBeUndefined();
    expect(await getRadarArticlesAsync({ site: { ...siteProfiles.arizona, key: 'unconfigured' } })).toEqual([]);
    fs.writeFileSync(snapshot, JSON.stringify({ ...JSON.parse(json), jobControl: {} }));
    expect(transfer('verify', snapshot).status).not.toBe(0);
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(getRadarArticleBySlugAsync(row.slug)).rejects.toBeInstanceOf(RadarUnavailableError);
    expect(warning).toHaveBeenCalledTimes(1);
    fs.unlinkSync(snapshot);
    await expect(getRadarArticleBySlugAsync(row.slug)).rejects.toBeInstanceOf(RadarUnavailableError);
    expect(await getRadarArticlesAsync()).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects broken mirrors and unsafe links without leaking content or leaving a partial snapshot', () => {
    for (const payload of [
      '{"private":',
      JSON.stringify({ ...mirror, articles: [article, article] }),
      JSON.stringify({ ...mirror, articles: [{ ...article, sourceUrl: 'javascript:private()' }] }),
    ]) {
      fs.writeFileSync(store, payload);
      const result = transfer('export', store, snapshot);
      expect(result.status).not.toBe(0);
      expect(result.stderr).not.toContain('private');
      expect(fs.existsSync(snapshot)).toBe(false);
    }
  });
});

it('shares live directory visibility and suppresses sample reviews', async () => {
  const business = { slug: 'live', address: 'Main St', status: 'live', verificationState: 'editor_verified' } as Business;
  const getListings = vi.spyOn(directory, 'getDirectoryBusinesses').mockResolvedValue([
    business, { ...business, status: 'pending_review', slug: 'pending' },
  ]);
  expect(await getRelatedBusinesses(['pending', 'live', 'live', 'elite-az-realty-team'])).toEqual([business]);
  expect(getListings).toHaveBeenCalledTimes(1);
  expect(getBusinessReviews('elite-az-realty-team')).toEqual([]);
  expect(getBusinessReviews('chen-cpa-associates')).toEqual([]);
  expect(getBusinessReviews('desert-spring-family-medicine')).toEqual([]);
});

it('does not let a future or invalid item make an archive appear fresh', () => {
  expect(isNewsFresh(['2099-01-01', 'invalid', '2026-01-01'], now)).toBe(false);
  expect(isNewsFresh(['2099-01-01', published], now)).toBe(true);
});

it('passes failed worker and lock errors through cron instead of reporting a successful skip', () => {
  const scripts = path.join(temp, 'scripts', 'arizona_radar');
  fs.mkdirSync(scripts, { recursive: true });
  const wrapper = path.join(scripts, 'cron_sync.sh');
  fs.copyFileSync('scripts/arizona_radar/cron_sync.sh', wrapper);
  // The copied wrapper loads only our temporary shell functions. No real job
  // executes, even on systems that have flock installed.
  fs.writeFileSync(path.join(temp, '.env.local'), [
    'flock() { return "$LOCK_STATUS"; }',
    'node() { return "$WORKER_STATUS"; }',
  ].join('\n'));
  const run = (lock: number, worker: number) => spawnSync('bash', [wrapper], {
    env: { NODE_ENV: 'test', PATH: process.env.PATH, LOCK_STATUS: String(lock), WORKER_STATUS: String(worker) },
    encoding: 'utf8',
  });
  expect(run(0, 0).status).toBe(0);
  const failure = run(0, 42);
  expect(failure.status).toBe(42);
  expect(failure.stdout).not.toContain('lock_busy');
  expect(run(1, 0).status).toBe(1);
  const conflict = run(75, 42);
  expect(conflict.status).toBe(0);
  expect(conflict.stdout).toContain('lock_busy');
});
