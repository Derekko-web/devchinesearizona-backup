import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { Business } from '@/lib/types';

// Owners can pick photos from their phone or computer, not only paste URLs (#578).

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const business = {
  id: 'b-1',
  slug: 'lotus-dental',
  heroImage: undefined,
  gallery: [],
} as unknown as Business;

describe('BusinessPhotoEditor photo picker', () => {
  it.each([
    ['en', 'Choose cover photo', 'Add photos', 'Choose photos from your phone or computer'],
    ['zh', '選擇封面照片', '加入照片', '從手機或電腦選擇照片'],
  ] as const)('offers cover and gallery photo buttons in %s', async (locale, cover, gallery, intro) => {
    const { BusinessPhotoEditor } = await import('@/components/directory/BusinessPhotoEditor');
    const html = renderToStaticMarkup(<BusinessPhotoEditor business={business} locale={locale} />);

    expect(html).toContain(cover);
    expect(html).toContain(gallery);
    expect(html).toContain(intro);

    const inputs = html.match(/<input[^>]*type="file"[^>]*>/g) ?? [];
    expect(inputs).toHaveLength(2);
    const [heroInput, galleryInput] = inputs;
    for (const input of inputs) {
      // Types the upload route accepts; iPhones convert HEIC photos to JPEG for these.
      expect(input).toContain('accept="image/jpeg,image/png,image/webp,image/gif"');
    }
    expect(heroInput).toContain('data-testid="photo-file-hero"');
    expect(heroInput).not.toContain('multiple');
    expect(galleryInput).toContain('data-testid="photo-file-gallery"');
    expect(galleryInput).toContain('multiple');
  });
});

// Each photo shows as a small picture, with the number of photos the owner's
// plan shows on the listing page (#634).
describe('BusinessPhotoEditor pictures and photo limit', () => {
  const photos = ['a', 'b', 'c', 'd', 'e'].map((name) => `https://images.example.com/${name}.jpg`);
  const withPhotos = (paidPlans: string[]) =>
    ({ id: 'b-2', slug: 'lotus-bakery', heroImage: photos[0], gallery: photos.slice(1), paidPlans }) as unknown as Business;

  it('shows each photo as a picture in page order, and says a free listing shows the first 4', async () => {
    const { BusinessPhotoEditor } = await import('@/components/directory/BusinessPhotoEditor');
    const zh = renderToStaticMarkup(<BusinessPhotoEditor business={withPhotos([])} locale="zh" />);
    const en = renderToStaticMarkup(<BusinessPhotoEditor business={withPhotos([])} locale="en" />);

    const thumbnails = zh.slice(zh.indexOf('data-testid="photo-thumbnails"'), zh.indexOf('</ol>'));
    expect([...thumbnails.matchAll(/<img[^>]*src="([^"]+)"/g)].map((match) => match[1])).toEqual(photos);
    expect(thumbnails).toContain('>封面<');
    expect(thumbnails.match(/data-shown="true"/g)).toHaveLength(4);
    expect(thumbnails.match(/data-shown="false"/g)).toHaveLength(1);
    expect(thumbnails.split('>不會顯示<')).toHaveLength(2);
    expect(thumbnails.match(/>移除</g)).toHaveLength(5);
    // The addresses are only inside the folded "by URL" fields.
    const outsideDetails = zh.slice(0, zh.indexOf('<details'));
    expect(outsideDetails).not.toMatch(/>https:\/\/images\.example\.com/);
    expect(zh).toContain('用網址加入或修改照片');

    expect(zh).toContain('你的商家頁只顯示前 4 張照片（含封面）。目前共 5 張，其中 1 張不會顯示在商家頁。');
    expect(en).toContain('Your listing page shows the first 4 photos, cover included. You have 5; 1 will not show on the page.');
  });

  it('says an Enhanced listing shows up to 12, and marks every photo shown', async () => {
    const { BusinessPhotoEditor } = await import('@/components/directory/BusinessPhotoEditor');
    const zh = renderToStaticMarkup(<BusinessPhotoEditor business={withPhotos(['enhanced-listing'])} locale="zh" />);

    expect(zh).toContain('你的進階商家頁最多顯示 12 張照片（含封面）。目前共 5 張，全部都會顯示。');
    expect(zh).not.toContain('data-shown="false"');
  });

  it('uses the same limit as the listing page', async () => {
    const { listingPagePhotoLimit } = await import('@/lib/business-photos');

    expect(listingPagePhotoLimit(undefined)).toBe(4);
    expect(listingPagePhotoLimit([])).toBe(4);
    expect(listingPagePhotoLimit(['sponsored-category'])).toBe(4);
    expect(listingPagePhotoLimit(['enhanced-listing'])).toBe(12);
  });

  it('with no photos yet, shows the plan line and no empty picture grid', async () => {
    const { BusinessPhotoEditor } = await import('@/components/directory/BusinessPhotoEditor');
    const html = renderToStaticMarkup(<BusinessPhotoEditor business={business} locale="zh" />);

    expect(html).toContain('你的商家頁只顯示前 4 張照片（含封面）。');
    expect(html).not.toContain('目前共');
    expect(html).not.toContain('data-testid="photo-thumbnails"');
  });
});
