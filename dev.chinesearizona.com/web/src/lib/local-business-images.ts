import 'server-only';

import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import sharp from 'sharp';

const fileId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/;
const maxBytes = 10 * 1024 * 1024;

async function storage() {
  const dir = process.env.DIRECTORY_IMAGE_ROOT;
  if (process.env.DIRECTORY_SOURCE !== 'local' || !dir || !isAbsolute(dir) || !process.getuid) return;
  try {
    const info = await lstat(dir);
    if (info.isDirectory() && info.uid === process.getuid() && (info.mode & 0o077) === 0) return dir;
  } catch { return; }
}

export async function localImageStorageReady() {
  return Boolean(await storage());
}

// Re-encode the decoded pixels, strip location/EXIF information and store only
// a random public asset ID. Never publish the upload or profile identifier.
export async function saveLocalBusinessImage(file: File) {
  const dir = await storage();
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!dir || !base || file.size > maxBytes || !file.size) throw new Error('Upload unavailable.');
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid image origin.');
  const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25_000_000, failOn: 'error' });
  const info = await input.metadata();
  if (!['jpeg', 'png', 'webp', 'gif'].includes(info.format) || file.type !== 'image/' + info.format) {
    throw new Error('Invalid image format.');
  }
  const bytes = await input.rotate().resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 }).toBuffer();
  if (bytes.length > maxBytes) throw new Error('Image too large.');
  const id = randomUUID() + '.webp';
  await writeFile(join(dir, id), bytes, { flag: 'wx', mode: 0o600 });
  return { path: id, url: new URL('/media/business/' + id, url).toString() };
}

export async function serveLocalBusinessImage(id: string) {
  const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  if (!fileId.test(id)) return missing();
  const dir = await storage();
  if (!dir) return missing();
  try {
    const file = await open(join(dir, id), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const info = await file.stat();
      if (!info.isFile() || info.size > maxBytes) return missing();
      return new Response(new Uint8Array(await file.readFile()), {
        headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=300',
          'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" },
      });
    } finally {
      await file.close();
    }
  } catch {
    return missing();
  }
}
