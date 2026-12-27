import 'server-only';

import { readFileSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';

import { directoryEditorialHolds } from '@/lib/business-directory-overrides';
import type { DirectoryBusinessRow } from '@/lib/directory';

// The file is a short-lived public projection. It is never an account, claims,
// promotion, or admin store. Reject extra fields rather than copying them.
const textFields = [
  'name_zh_tw', 'short_description_en', 'short_description_zh_tw', 'description_en', 'description_zh_tw',
  'region', 'address', 'service_area_text', 'phone', 'website', 'menu_url', 'profession', 'price_range', 'last_updated',
] as const;
const flags = ['accepts_wechat_pay', 'accepts_alipay', 'chinese_menu_or_forms', 'newcomer_friendly'] as const;
const categories = new Set([
  'real-estate', 'medical', 'legal-finance', 'dining', 'shopping', 'beauty-wellness', 'local-services',
  'home-services', 'moving', 'education', 'faith-community', 'travel', 'jobs',
]);
const fields = new Set<string>([
  ...textFields, ...flags, 'slug', 'name_en', 'city', 'category_slug', 'status', 'verification_state',
  'services_json', 'hours_json', 'search_aliases', 'languages', 'lat', 'lng',
]);
type PublicRow = Omit<DirectoryBusinessRow, 'id' | 'category'> & { category_slug: string };
export type DirectorySnapshot = { generatedAt: string; listings: PublicRow[] };
const maxAge = 30 * 86_400_000;
const maxSize = 16 * 1024 * 1024;
let cache: { key: string; snapshot: DirectorySnapshot } | undefined;

function reject(): never {
  throw new Error('Public directory snapshot is unavailable or invalid.');
}

function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validUrl(value: unknown) {
  if (!value) return true;
  try {
    const url = new URL(String(value));
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function coordinate(value: unknown, max: number) {
  return value == null || ((typeof value === 'number' || (typeof value === 'string' && value.trim())) &&
    Number.isFinite(Number(value)) && Math.abs(Number(value)) <= max);
}

function checkFreshness(date: string, now: number) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(date)) reject();
  const age = now - Date.parse(date);
  if (!Number.isFinite(age) || age < -300_000 || age > maxAge) reject();
}

function isSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function isPublicRow(row: unknown): row is PublicRow {
  if (!object(row) || row.status !== 'live' || !isSlug(row.slug) || !isSlug(row.category_slug) || !categories.has(row.category_slug) ||
      typeof row.name_en !== 'string' || !row.name_en.trim() || typeof row.city !== 'string' || !row.city.trim() ||
      typeof row.verification_state !== 'string' ||
      /[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+/.test(JSON.stringify(row)) ||
      !['editor_verified', 'claimed', 'unverified'].includes(String(row.verification_state)) ||
      !Object.keys(row).every((key) => fields.has(key))) return false;
  if (!textFields.every((key) => row[key] == null || typeof row[key] === 'string') ||
      !flags.every((key) => row[key] == null || typeof row[key] === 'boolean') ||
      !validUrl(row.website) || !validUrl(row.menu_url) ||
      !coordinate(row.lat, 90) || !coordinate(row.lng, 180)) return false;
  for (const key of ['languages', 'search_aliases', 'services_json', 'hours_json']) {
    const values = row[key];
    if (values == null) continue;
    if (!Array.isArray(values) || !values.every((value) => {
      if (typeof value === 'string') return key !== 'hours_json';
      if (!object(value) || !['services_json', 'hours_json'].includes(key)) return false;
      const keys = key === 'hours_json' ? ['label', 'value'] : ['en', 'zh'];
      return Object.entries(value).every(([k, v]) => keys.includes(k) && (v == null || typeof v === 'string'));
    })) return false;
  }
  return true;
}

export function validateSnapshot(value: unknown, now = Date.now()): DirectorySnapshot {
  if (!object(value) || value.version !== 1 || typeof value.generatedAt !== 'string' ||
      !Array.isArray(value.listings) || !value.listings.length ||
      !Object.keys(value).every((k) => ['version', 'generatedAt', 'listings', 'suppressedSlugs'].includes(k))) reject();
  checkFreshness(value.generatedAt, now);
  const held = value.suppressedSlugs ?? [];
  if (!Array.isArray(held) || !held.every(isSlug)) reject();
  // Health and the public pages must see exactly the same population,
  // even when restoring a projection made before a hold was placed.
  const blocked = new Set([...directoryEditorialHolds, ...held]);
  const seen = new Set<string>();
  const listings: PublicRow[] = [];
  for (const row of value.listings) {
    if (!isPublicRow(row) || seen.has(row.slug)) reject();
    seen.add(row.slug);
    if (!blocked.has(row.slug)) listings.push(row);
  }
  if (!listings.length) reject();
  return { generatedAt: value.generatedAt, listings };
}

// Publish atomically by renaming a validated file on the same filesystem.
// Check the file on every access so a withdrawal does not wait for a cache TTL.
export function readDirectorySnapshot(): DirectorySnapshot {
  const path = process.env.DIRECTORY_SNAPSHOT_PATH;
  if (!path || !isAbsolute(path)) reject();
  try {
    const info = statSync(path);
    if (!info.isFile() || info.size > maxSize) reject();
    const key = [path, info.ino, info.size, info.mtimeMs, info.ctimeMs].join(':');
    if (cache?.key === key) {
      checkFreshness(cache.snapshot.generatedAt, Date.now());
      return cache.snapshot;
    }
    const snapshot = validateSnapshot(JSON.parse(readFileSync(path, 'utf8')));
    cache = { key, snapshot };
    return snapshot;
  } catch {
    cache = undefined;
    return reject();
  }
}
