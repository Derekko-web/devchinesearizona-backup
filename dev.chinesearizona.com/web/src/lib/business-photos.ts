import { MAX_BUSINESS_GALLERY_IMAGES } from '@/lib/business-media';
import { isIllustrationImageUrl } from '@/lib/directory-ai-replacements';

// How many photos a listing page shows, the cover included: the first 4, or
// every photo up to 12 with an Enhanced listing (#408). The listing page and
// the owner's photo editor both use this, so they always agree (#634).
export const FREE_LISTING_PAGE_PHOTOS = 4;

export function listingPagePhotoLimit(paidPlans?: readonly string[] | null): number {
  return paidPlans?.includes('enhanced-listing') ? MAX_BUSINESS_GALLERY_IMAGES : FREE_LISTING_PAGE_PHOTOS;
}

/**
 * Picks the photos a business page can honestly show.
 *
 * Some imported galleries captured Wix "blur" preview URLs (tiny, blurred
 * thumbnails Wix shows while the real image loads). Those look broken on our
 * pages, so they are skipped. AI-made illustrations are skipped too: they are
 * not photos of the business (issue #473). Duplicates are dropped by path.
 */
export function isBlurredPreviewImage(url: string): boolean {
  return /static\.wixstatic\.com\/.*[,/]blur_\d+/i.test(url);
}

export function selectRealBusinessPhotos(
  urls: ReadonlyArray<string | null | undefined>,
  limit = 4
): string[] {
  const seen = new Set<string>();
  const photos: string[] = [];

  for (const url of urls) {
    if (!url || isBlurredPreviewImage(url) || isIllustrationImageUrl(url)) {
      continue;
    }

    const key = url.split('?')[0] ?? url;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    photos.push(url);

    if (photos.length >= limit) {
      break;
    }
  }

  return photos;
}
