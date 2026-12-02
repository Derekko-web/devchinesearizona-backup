// Category, city and profession pages show this many listings at a time, like
// search (#619). Page 1 keeps the plain URL; later pages add ?page=N.
export const LISTING_PAGE_SIZE = 24;

export type ListingPage<T> = {
  items: T[];
  currentPage: number;
  totalPages: number;
  total: number;
  // 1-based numbers of the first and last listing on this page; 0 when empty.
  firstNumber: number;
  lastNumber: number;
};

// Reads ?page=. Anything that is not a whole number from 1 up reads as page 1.
export function parseListingPage(value?: string | string[]): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw.trim())) {
    return 1;
  }

  const parsed = Number(raw.trim());
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function listingPageCount(total: number, pageSize = LISTING_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

// One page of a list, or null when the page is past the last one (the route
// answers 404, so there is no endless run of empty pages).
export function paginateListings<T>(
  items: readonly T[],
  page = 1,
  pageSize = LISTING_PAGE_SIZE
): ListingPage<T> | null {
  const totalPages = listingPageCount(items.length, pageSize);
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    return null;
  }

  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    currentPage: page,
    totalPages,
    total: items.length,
    firstNumber: pageItems.length > 0 ? start + 1 : 0,
    lastNumber: start + pageItems.length,
  };
}

export function listingPageHref(basePath: string, page: number): string {
  return page > 1 ? `${basePath}?page=${page}` : basePath;
}
