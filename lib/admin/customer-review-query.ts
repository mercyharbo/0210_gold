import type { ApiResponse } from '@/lib/api/types'
import { isReviewReadKey } from '@/lib/reviews/review-reads'
import type { AdminReview, AdminReviewPage, ReviewFilter } from '@/types/admin-reviews'

const PAGE_SIZE = '24'
const adminReviewsPath = '/api/admin/reviews'

function searchTerm(search: string) {
  return search.trim().slice(0, 200)
}

export function adminCustomersQuery(search: string, page: number) {
  const query = new URLSearchParams({ page: String(page), page_size: PAGE_SIZE })
  const q = searchTerm(search)

  if (q) query.set('q', q)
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

export function isAdminReviewKey(key: unknown) {
  return typeof key === 'string' && key.startsWith(`${adminReviewsPath}?`)
}

// Moderation changes admin queues, the customer's list and public approved lists with their rating summaries.
export function isModeratedReviewKey(key: unknown) {
  return isAdminReviewKey(key) || isReviewReadKey(key)
}

// Shows the confirmed server record on cached admin pages until revalidation completes.
export function replaceAdminReview(saved: AdminReview) {
  return (current?: ApiResponse<AdminReviewPage>) => {
    if (!current?.data) return current

    return {
      ...current,
      data: {
        ...current.data,
        items: current.data.items.map((review) => review.id === saved.id ? saved : review),
      },
    }
  }
}
