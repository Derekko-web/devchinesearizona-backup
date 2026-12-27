import { chmodSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { uploadBusinessImageForProfile } from '@/lib/business-image-storage';
import { localImageStorageReady, serveLocalBusinessImage } from '@/lib/local-business-images';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ca-images-'));
  vi.stubEnv('DIRECTORY_SOURCE', 'local');
  vi.stubEnv('DIRECTORY_IMAGE_ROOT', root);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://chinesearizona.com');
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

function upload(file: File) {
  return uploadBusinessImageForProfile({ file, target: 'gallery', locale: 'en', profileId: 'private-id' });
}

it('converts an owner image to WebP without metadata, original filename or profile ID', async () => {
  const data = await sharp({ create: { width: 2500, height: 600, channels: 3, background: '#8c1f20' } })
    .withMetadata().jpeg().toBuffer();
  const result = await upload(new File([new Uint8Array(data)], 'private.jpg', { type: 'image/jpeg' }));
  expect(result.url).toBe('https://chinesearizona.com/media/business/' + result.path);
  expect(result.url).not.toContain('private');
  const response = await serveLocalBusinessImage(result.path);
  expect(response.headers.get('content-type')).toBe('image/webp');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  const info = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  expect(info.width).toBe(2048);
  expect(info.exif).toBeUndefined();
});

it('rejects invalid files, arbitrary paths, symbolic links and shared storage', async () => {
  await expect(upload(new File(['<html>'], 'photo.jpg', { type: 'image/jpeg' }))).rejects.toThrow();
  expect((await serveLocalBusinessImage('../test')).status).toBe(404);
  const id = '00000000-0000-4000-8000-000000000000.webp';
  symlinkSync(join(root, 'missing'), join(root, id));
  expect((await serveLocalBusinessImage(id)).status).toBe(404);
  chmodSync(root, 0o755);
  expect(await localImageStorageReady()).toBe(false);
});
