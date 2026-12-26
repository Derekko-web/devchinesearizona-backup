import 'server-only';
import { NextResponse } from 'next/server';

import { isReadOnlyDirectory, directoryFixturesEnabled } from '@/lib/directory-mode';
import { readDirectorySnapshot } from '@/lib/directory-snapshot';
import { probeDirectoryDatabase } from '@/lib/directory-database';

// Only the Arizona directory depends on this source. Independent articles,
// event pages, static assets and other metros can still respond during a fault.
const publicRoute = /^\/(?:business(?:\/|$)|directory(?:\/|$)|sitemap\.xml$|$)/;
const ownerRoute = /^\/(?:auth|dashboard|admin|add-business|advertise|profile)(?:\/|$)/;
const writeRoute = /^\/api\/(?:admin|auth|advertise|business-claims|directory|newsletter|report|shop)(?:\/|$)/;
const headers = { 'Cache-Control': 'private, no-store', 'Retry-After': '120' };
let probe: { expires: number; ready: Promise<boolean> } | undefined;

export function getSnapshotInfo() {
  try {
    const { generatedAt, listings } = readDirectorySnapshot();
    return { generatedAt, rows: listings.length };
  } catch {
    return null;
  }
}

// Share the bounded probe. A crawler burst must not result in a probe per URL.
function databaseReady() {
  if (!probe || Date.now() >= probe.expires || process.env.NODE_ENV === 'test') {
    probe = { expires: Date.now() + 30_000, ready: probeDirectoryDatabase().then((result) => result.ok) };
  }
  return probe.ready;
}

export async function directoryUnavailable(pathname: string, method: string): Promise<NextResponse | undefined> {
  const path = pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  const readOnly = isReadOnlyDirectory();
  const paused = readOnly && (ownerRoute.test(path) || writeRoute.test(path));
  if (!paused && (!publicRoute.test(path) || directoryFixturesEnabled())) return;
  if (!paused && (readOnly ? getSnapshotInfo() : await databaseReady())) return;

  const zh = path !== pathname;
  if (path.startsWith('/api/')) {
    return NextResponse.json({ ok: false, message: 'Directory changes are paused. Please try again later.' },
      { status: 503, headers });
  }
  const title = paused
    ? (zh ? '帳號與商家更新暫停服務' : 'Accounts and listing changes are paused')
    : (zh ? '商家目錄暫時無法使用' : 'The business directory is temporarily unavailable');
  const note = paused
    ? (zh ? '您仍可搜尋商家並直接聯絡店家。' : 'You can still search and contact businesses directly.')
    : (zh ? '請稍後重試。您仍可瀏覽社區資訊。' : 'Please try again in a few minutes. Community information is still available.');
  const link = paused ? (zh ? '搜尋商家' : 'Browse businesses') : (zh ? '社區資訊' : 'Explore the community');
  const href = (zh ? '/zh' : '') + (paused ? '/business' : '/community');
  const html = `<!doctype html><html lang="${zh ? 'zh-Hant-TW' : 'en'}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Chinese Arizona</title>
    <style>body{margin:0;background:#fbf6ee;color:#392923;font:1.1rem/1.6 system-ui}main{max-width:38rem;margin:12vh auto;padding:1.5rem}
    h1{font:600 clamp(2rem,6vw,3rem)/1.2 Georgia,serif}strong,a{color:#9f3226}a{display:inline-block;padding:12px 0}</style>
    </head><body><main><strong>Chinese Arizona</strong><h1>${title}</h1><p>${note}</p><a href="${href}">${link} →</a></main></body></html>`;
  return new NextResponse(method === 'HEAD' ? null : html, {
    status: 503, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
  });
}
