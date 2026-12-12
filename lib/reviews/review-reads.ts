export const accountReviewsKey = '/api/account/reviews'

export function productReviewsKey(slug: string, page: number) {
  return `/api/catalog/products/${encodeURIComponent(slug)}/reviews?page=${page}&page_size=24`
}

export function reviewEligibilityKey(productId: string) {
  return `${accountReviewsKey}/${encodeURIComponent(productId)}/eligibility`
}

// Review writes affect the customer's list, private editor and approved public lists.
export function isReviewReadKey(key: unknown) {
  return typeof key === 'string' && (
    key.startsWith(`${accountReviewsKey}?`) ||
    (key.startsWith(`${accountReviewsKey}/`) && key.endsWith('/eligibility')) ||
    (key.startsWith('/api/catalog/products/') && key.includes('/reviews?'))
  )
}
