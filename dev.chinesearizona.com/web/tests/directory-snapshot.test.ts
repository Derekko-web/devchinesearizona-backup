import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/health/route';
import { getDirectoryBusinessBySlug, getDirectoryBusinesses, getDirectoryBusinessSlugs } from '@/lib/directory';
import { readDirectorySnapshot, validateSnapshot } from '@/lib/directory-snapshot';
import { proxy } from '@/proxy';

const row = { slug: 'river-clinic', name_en: 'River Clinic', city: 'Mesa', category_slug: 'medical',
  address: '1 Test Rd', languages: ['Mandarin'], status: 'live', verification_state: 'editor_verified' };
const other = { ...row, slug: 'west-clinic', name_en: 'West Clinic' };
const held = { ...row, slug: 'bido-cafe' };
const document = (extra = {}) => ({ version: 1, generatedAt: new Date().toISOString(), listings: [row, other], ...extra });
let dir: string;
let file: string;

function publish(extra = {}) {
  writeFileSync(file + '.new', JSON.stringify(document(extra)));
  renameSync(file + '.new', file);
}

function request(path: string, method = 'GET', host = 'chinesearizona.com') {
  return proxy(new NextRequest(`https://${host}${path}`, { method, headers: { host } }));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'directory-read-'));
  file = join(dir, 'public.json');
  vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
  vi.stubEnv('DIRECTORY_SNAPSHOT_PATH', file);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://chinesearizona.com');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe('an explicitly selected public directory export', () => {
  it('describes the unpaid sort and offers only supported payment methods in both languages', async () => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    publish({ listings: [row, { ...held, accepts_alipay: true }] });
    for (const locale of ['en', 'zh'] as const) {
      const html = renderToStaticMarkup(await DirectoryPageView({ locale, searchParams: {} }));
      expect(html).toContain(locale === 'zh' ? '預設排序' : 'Default order');
      expect(html).not.toMatch(/Sponsored first|贊助優先|name="payment"/);
    }
    publish({ listings: [row, { ...other, city: 'Phoenix', accepts_wechat_pay: true }] });
    // Filter options use the whole public set, even on a search for Mesa.
    const search = renderToStaticMarkup(await DirectoryPageView({ locale: 'zh', searchParams: { city: 'Mesa', q: 'River' } }));
    expect(search).toContain('最符合搜尋');
    expect(search).toContain('<option value="wechat-pay">微信支付</option>');
    expect(search).not.toContain('value="alipay"');
    const saved = renderToStaticMarkup(await DirectoryPageView({ locale: 'en', searchParams: { payment: 'alipay' } }));
    expect(saved).toContain('<option value="alipay" selected="">Alipay</option>');
    expect(saved).toContain('aria-label="Remove Alipay filter"');
    expect(saved).toContain('data-testid="directory-no-results"');
  });

  it('orders a public export by its matching coordinates only and keeps missing pins last', async () => {
    const entries = [
      { ...row, slug: 'lotus-west', name_en: 'Lotus West', lat: 33.4, lng: -111.8 },
      { ...row, slug: 'lotus-center', name_en: 'Lotus Center', lat: 33.41, lng: -111.8 },
      { ...row, slug: 'lotus-east', name_en: 'Lotus East', lat: 33.45, lng: -111.8 },
      { ...row, slug: 'lotus-office', name_en: 'Lotus Office' },
      { ...other, lat: 35, lng: -111.8 },
    ];
    publish({ listings: entries });
    const filters = { city: 'Mesa', q: 'lotus', sort: 'distance' } as const;
    expect((await getDirectoryBusinesses(filters)).map((item) => item.slug)).toEqual([
      'lotus-center', 'lotus-west', 'lotus-east', 'lotus-office',
    ]);
    const { DirectoryPageView } = await import('@/views/directory-page');
    const html = renderToStaticMarkup(await DirectoryPageView({ locale: 'en', searchParams: filters }));
    expect(html).toContain('3 of 4 results have coordinates');
    expect(html).toContain('average location');
  });

  it.each(['en', 'zh'] as const)('explains sparse map coverage for a saved sort in %s', async (locale) => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    const render = async () => renderToStaticMarkup(await DirectoryPageView({
      locale, searchParams: { city: 'Mesa', sort: 'distance' },
    }));
    publish();
    const missing = await render();
    expect(missing).toMatch(/<option value="distance" disabled=""/);
    expect(missing).toContain(locale === 'en' ? 'These results have no coordinates' : '符合條件的商家都沒有座標');
    expect(missing).toContain('<option value="featured" selected="">');
    publish({ listings: [row, { ...other, lat: 33.42, lng: -111.8 }] });
    const partial = await render();
    expect(partial).toContain(locale === 'en' ? 'Only 1 of 2 results' : '只有 1 家有座標');
    expect(partial).toContain(locale === 'en' ? 'Mapped first' : '有座標優先');
    expect(partial).not.toMatch(/Nearest first|距離最近/);
    expect(partial).toContain('aria-describedby="directory-map-hint"');
    expect(partial).toContain('<option value="distance" selected="">');
  });

  it('keeps other city directories independent of Arizona payment and sort choices', async () => {
    const { DirectoryPageView } = await import('@/views/directory-page');
    const { siteProfiles } = await import('@/lib/site-config');
    publish();
    const html = renderToStaticMarkup(await DirectoryPageView({ site: siteProfiles.austin, locale: 'en', searchParams: {} }));
    expect(html).toContain('Sponsored first');
    expect(html).toContain('value="alipay"');
    expect(html).toContain('value="wechat-pay"');
  });

  it('serves records without any database traffic and tells operators that writes are off', async () => {
    publish({ listings: [row, other, held] });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://unused.invalid');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'unused');
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ mode: 'snapshot', ok: true, readOnly: true, snapshot: { rows: 2 },
      checks: { writes: { ok: false, required: false }, supabaseReachable: { required: false } } });
    expect((await request('/business')).status).toBe(200);
    expect(await getDirectoryBusinessSlugs()).toEqual([row.slug, other.slug]);
    expect(await getDirectoryBusinessBySlug(row.slug)).toMatchObject({ categorySlug: 'medical', sponsored: false });
    expect(await getDirectoryBusinessBySlug(held.slug, { includeNonPublic: true })).toBeUndefined();
    expect(await getDirectoryBusinessBySlug('old-town-taste-tempe')).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps the export on standby while local is selected and rechecks it on rollback', async () => {
    publish();
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('DIRECTORY_REST_SOCKET', join(dir, 'not-running.sock'));
    vi.stubEnv('LOCAL_AUTH_PORT', '');
    const local = await GET();
    expect(local.status).toBe(503);
    expect(await local.json()).toMatchObject({ mode: 'local', readOnly: false, ok: false });

    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(await (await GET()).json()).toMatchObject({ mode: 'snapshot', readOnly: true, ok: true, snapshot: { rows: 2 } });
    expect(await getDirectoryBusinessSlugs()).toEqual([row.slug, other.slug]);
    rmSync(file);
    expect((await GET()).status).toBe(503);
  });

  it('rejects an apparently populated snapshot when every listing is on hold', async () => {
    publish({ listings: [held, { ...other, slug: 'tipsy-chicken-mesa' }] });
    expect(() => readDirectorySnapshot()).toThrow();
    expect((await GET()).status).toBe(503);
    expect(await getDirectoryBusinesses()).toEqual([]);
  });

  it('withdraws a listing immediately on atomic replacement and drops unreadable or expired data', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    publish();
    expect(await getDirectoryBusinessBySlug(row.slug)).toBeDefined();
    publish({ suppressedSlugs: [row.slug] });
    expect(await getDirectoryBusinessBySlug(row.slug)).toBeUndefined();
    expect(await getDirectoryBusinessSlugs()).toEqual([other.slug]);
    vi.setSystemTime(Date.now() + 31 * 86_400_000);
    expect(() => readDirectorySnapshot()).toThrow();
    expect(await getDirectoryBusinesses()).toEqual([]);
    expect((await GET()).status).toBe(503);
    writeFileSync(file, 'invalid');
    expect((await request('/sitemap.xml')).status).toBe(503);
  });

  it.each([
    { status: 'suppressed' }, { status: 'stale' }, { category_slug: 'no-such-category' }, { description_en: 'Write to person@test.org.' }, { email: 'private@example.org' },
    { owner_profile: { id: 'owner' } }, { sponsored: true }, { website: 'javascript:alert(1)' },
    { menu_url: 'https://user:pass@example.org' }, { lat: 220 }, { languages: [1] },
    { services_json: [{ en: 'entry', internal: 'private' }] }, { hours_json: ['bad'] }, { slug: '../slug' },
  ])('rejects an invalid or private field %j', (invalid) => {
    expect(() => validateSnapshot(document({ listings: [{ ...row, ...invalid }] }))).toThrow();
  });

  it('rejects missing provenance, duplicate slugs, an empty directory and future dates', () => {
    for (const invalid of [null, {}, document({ version: 2 }), document({ listings: [row, row] }), document({ listings: [] }),
      document({ generatedAt: 'invalid' }), document({ generatedAt: new Date(Date.now() + 86400_000).toISOString() })]) {
      expect(() => validateSnapshot(invalid)).toThrow();
    }
  });

  it('keeps independent routes, static assets and other cities reachable during an outage', async () => {
    expect((await request('/community')).status).toBe(200);
    expect((await request('/_next/static/test.js')).status).toBe(200);
    expect((await request('/business', 'GET', 'chineseaustin.com')).status).toBe(200);
    expect((await request('/business', 'HEAD')).status).toBe(503);
    const res = await request('/zh/business/unknown');
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('120');
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(await res.text()).toContain('商家目錄暫時無法使用');
  });

  it('does not accept unsaved changes, payments or owner sessions', async () => {
    publish();
    for (const path of ['/api/directory/inquiries', '/api/shop/webhooks/stripe', '/api/business-claims', '/api/auth/login']) {
      const response = await request(path, 'POST');
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ ok: false });
    }
    expect((await request('/zh/add-business')).status).toBe(503);
    expect((await request('/advertise')).status).toBe(503);
    expect((await request('/api/health')).status).toBe(200);
  });

  it('never chooses fixtures due to missing credentials, a quota response or an empty database', async () => {
    vi.stubEnv('DIRECTORY_SOURCE', 'database');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    expect(await getDirectoryBusinesses()).toEqual([]);
    expect(await getDirectoryBusinessBySlug('old-town-taste-tempe')).toBeUndefined();
    expect((await request('/')).status).toBe(503);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://backend.invalid');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test');
    const fetch = vi.fn(async () => new Response('[]', { status: 402 }));
    vi.stubGlobal('fetch', fetch);
    expect((await request('/business')).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockResolvedValueOnce(new Response('[]'));
    expect((await request('/zh')).status).toBe(503);
  });
});
