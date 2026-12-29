'use client'

import { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { useReviewPermissions } from '@/hooks/use-review-permissions'
import { useAdminReviews } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { adminReviewsQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import { ReviewFilters } from './review-filters'
import { ReviewsTable } from './reviews-table'
import { ReviewDetailSheet } from './review-detail-sheet'
import { ModerationDialog } from './moderation-dialog'

export function AdminReviews() {
  const { search, status, rating, page, selectedId, moderation, checkedIds, setPage, reset } = useStoreAdminReviews()
  const debouncedSearch = useDebouncedValue(search)
  const { canView, approve, reject } = useReviewPermissions()
  const pending = search.trim() !== debouncedSearch.trim()
  const query = pending || !canView ? null : adminReviewsQuery({ search: debouncedSearch, status, rating, page })
  const { data, error, isLoading, isValidating, mutate } = useAdminReviews(query)

  // Losing access hides cached private records and closes their details and actions.
  const restricted = !canView || error?.status === 401 || error?.status === 403
  const reviews = restricted || pending ? undefined : data?.data
  const selectedReview = reviews?.items.find((review) => review.id === selectedId)
  const moderationReview = reviews?.items.find((review) => review.id === moderation?.id)
  const allowed = moderation?.status === 'approved' ? approve : reject
  const batch = reviews?.items.filter(review => checkedIds.includes(review.id)) ?? []
  const bulk = moderation?.id === null && batch.length > 0 && batch.length === checkedIds.length
  const hasFilters = Boolean(debouncedSearch.trim()) || rating !== 'all'

  useEffect(() => () => reset(), [reset])

  function refresh() {
    void mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6 print:hidden'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Reviews' description='Read customer feedback and manage product-review visibility.' />
        <Button variant='outline' className='h-10' disabled={isValidating || pending || !canView} onClick={refresh}>
          <RefreshCw aria-hidden='true' /> Refresh
        </Button>
      </div>

      <ReviewFilters />
      <ReviewsTable
        data={reviews}
        isLoading={isLoading || pending}
        busy={isValidating || pending}
        error={error?.message}
        status={status}
        hasFilters={hasFilters}
        onRetry={refresh}
        onPageChange={setPage}
      />

      {!restricted && <ReviewDetailSheet review={selectedReview} />}
      {allowed && moderationReview && (
        <ModerationDialog key={moderationReview.id} review={moderationReview} />
      )}
      {allowed && bulk && <ModerationDialog key='batch' batch={batch} />}
    </div>
  )
}
