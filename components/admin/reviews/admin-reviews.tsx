'use client'

import { RefreshCw, Search } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAdminReviews } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { adminReviewsQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import type { ReviewFilter } from '@/types/admin-reviews'
import { ReviewFilters } from './review-filters'
import { ReviewsTable } from './reviews-table'
import { ReviewDetailSheet } from './review-detail-sheet'
import { ModerationDialog } from './moderation-dialog'

const statuses: ReviewFilter[] = ['pending', 'approved', 'rejected', 'all']

export function AdminReviews() {
  const { search, status, rating, page, selectedId, moderation, setSearch, setStatus, setPage } = useStoreAdminReviews()
  const debouncedSearch = useDebouncedValue(search)
  const query = adminReviewsQuery({ search: debouncedSearch, status, rating, page })
  const { data, error, isLoading, isValidating, mutate } = useAdminReviews(query)

  // Losing access hides cached private records and closes their details and actions.
  const restricted = error?.status === 401 || error?.status === 403
  const reviews = restricted ? undefined : data?.data
  const selectedReview = reviews?.items.find((review) => review.id === selectedId)
  const moderationReview = reviews?.items.find((review) => review.id === moderation?.id)
  const hasFilters = Boolean(debouncedSearch.trim()) || rating !== 'all'

  function refresh() {
    void mutate().catch(() => undefined)
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Reviews' description='Read customer feedback and manage product-review visibility.' />
        <Button variant='outline' className='h-10' disabled={isValidating} onClick={refresh}>
          <RefreshCw aria-hidden='true' /> Refresh
        </Button>
      </div>

      <Tabs value={status} onValueChange={(value) => { if (statuses.includes(value as ReviewFilter)) setStatus(value as ReviewFilter) }}>
        <TabsList
          aria-label='Review status'
          className='max-w-full justify-start overflow-x-auto rounded-md p-1 group-data-horizontal/tabs:h-11'
        >
          {statuses.map((value) => (
            <TabsTrigger key={value} value={value} className='h-full rounded px-2 text-xs sm:px-4 sm:text-sm'>
              {value[0].toUpperCase() + value.slice(1)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={status} className='flex min-w-0 flex-col gap-5 pt-4'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <label className='relative w-full sm:max-w-sm'>
              <span className='sr-only'>Search review text, customer or product</span>
              <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
              <Input
                className='h-10 pl-10'
                maxLength={200}
                placeholder='Search reviews'
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <ReviewFilters />
          </div>
          <ReviewsTable
            data={reviews}
            isLoading={isLoading}
            busy={isValidating}
            error={error?.message}
            status={status}
            hasFilters={hasFilters}
            onRetry={refresh}
            onPageChange={setPage}
          />
        </TabsContent>
      </Tabs>

      {!restricted && <ReviewDetailSheet review={selectedReview} />}
      {moderationReview && <ModerationDialog key={`${moderationReview.id}:${moderation?.status}`} review={moderationReview} />}
    </div>
  )
}
