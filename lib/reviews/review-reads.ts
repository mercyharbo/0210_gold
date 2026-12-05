export const accountReviewsKey = '/api/account/reviews'

export function productReviewsKey(slug: string, page: number) {
  return `/api/catalog/products/${encodeURIComponent(slug)}/reviews?page=${page}&page_size=24`
}

// Review writes affect the customer's list and approved public lists.
export function isReviewReadKey(key: unknown) {
  return typeof key === 'string' && (
    key.startsWith(`${accountReviewsKey}?`) ||
    (key.startsWith('/api/catalog/products/') && key.includes('/reviews?'))
  )
}
