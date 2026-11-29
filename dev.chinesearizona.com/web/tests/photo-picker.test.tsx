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
