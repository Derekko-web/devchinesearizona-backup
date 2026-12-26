export type DirectorySearchParams = Partial<Record<
  'q' | 'city' | 'category' | 'language' | 'payment' | 'minRating' | 'sort' | 'page',
  string | string[]
>>;

// Next passes repeated search parameters as arrays. Use the first value,
// like URLSearchParams.get, in both the page and its canonical metadata.
export function directorySearchParams(params: DirectorySearchParams = {}) {
  function first(value?: string | string[]) {
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  }
  return {
    q: first(params.q),
    city: first(params.city),
    category: first(params.category),
    language: first(params.language),
    payment: first(params.payment),
    minRating: first(params.minRating),
    sort: first(params.sort),
    page: first(params.page),
  };
}
