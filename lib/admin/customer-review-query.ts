import { isReviewReadKey } from '@/lib/reviews/review-reads'
import type { CustomerControls } from '@/types/admin-customers'
import type { ReviewFilter } from '@/types/admin-reviews'

const PAGE_SIZE = '24'
const adminReviewsPath = '/api/admin/reviews'

function searchTerm(search: string) {
  return search.trim().slice(0, 200)
}

export function adminCustomersQuery(search: string, page: number, controls?: CustomerControls) {
  const query = new URLSearchParams({ page: String(page), page_size: PAGE_SIZE })
  const q = searchTerm(search)

  if (q) query.set('q', q)
  if (controls && controls.buyer !== 'all') {
    query.set('buyer', controls.buyer)
  }
  if (controls && (controls.sort !== 'joined' || controls.direction !== 'desc')) {
    query.set('sort', controls.sort)
    query.set('direction', controls.direction)
  }
  return query.toString()
}

// Identity IDs are opaque strings, so they are encoded rather than validated as UUIDs.
export function adminCustomerKey(id: string) {
  return `/api/admin/customers/${encodeURIComponent(id)}`
}

export function customerOrdersQuery(customerId: string, page: number) {
  return new URLSearchParams({ customer_id: customerId, page: String(page), page_size: PAGE_SIZE }).toString()
}

// "All" filters are omitted, never sent as empty values.
export function adminReviewsQuery({ search, status, rating, page }: {
  search: string
  status: ReviewFilter
  rating: string
  page: number
}) {
  const query = new URLSearchParams({ page: String(page), page_size: PAGE_SIZE })
  const q = searchTerm(search)

  if (status !== 'all') query.set('status', status)
  if (rating !== 'all') query.set('rating', rating)
  if (q) query.set('q', q)
  return query.toString()
}

export function adminReviewsKey(query: string) {
  return `${adminReviewsPath}?${query}`
}

function isAdminReviewKey(key: unknown) {
  return typeof key === 'string' && key.startsWith(`${adminReviewsPath}?`)
}

// Moderation changes admin queues, the customer's list and public approved lists with their rating summaries.
export function isModeratedReviewKey(key: unknown) {
  return isAdminReviewKey(key) || isReviewReadKey(key)
}
