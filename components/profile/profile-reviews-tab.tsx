'use client'

import { MessageSquare } from 'lucide-react'
import { useState } from 'react'

import { ReviewPagination } from '@/components/catalog/review-pagination'
import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccountReviews } from '@/hooks/use-account-endpoint'

import { ProfileReviewCard } from './profile-review-card'
import { ProfileReviewDialog } from './profile-review-dialog'

export function ProfileReviewsTab() {
  const [page, setPage] = useState(1)
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const { data, error, isLoading, isValidating, mutate } = useAccountReviews(page)

  const sessionRejected = error?.status === 401 || error?.status === 403 || error?.status === 409
  const reviewPage = sessionRejected ? undefined : data?.data
  const editingReview = reviewPage?.items.find((review) => review.id === editingReviewId)

  const missingPage = reviewPage && reviewPage.items.length === 0 && reviewPage.page > 1

  function refreshReviews() {
    void mutate().catch(() => undefined)
  }

  return (
    <section aria-labelledby='reviews-heading' className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h2 id='reviews-heading' className='text-xl font-medium'>My reviews</h2>
          {reviewPage && !error && (
            <Button type='button' variant='outline' disabled={isValidating} onClick={refreshReviews}>
              {isValidating ? 'Refreshing…' : 'Refresh reviews'}
            </Button>
          )}
        </div>
        <p className='text-sm leading-6'>
          Share your experience with pieces you have purchased. New and edited reviews are published after approval.
        </p>
      </div>

      {isLoading && !reviewPage && (
        <div role='status' aria-busy='true' className='flex flex-col gap-3'>
          <span className='sr-only'>Loading your reviews...</span>
          {[0, 1].map((row) => (
            <Skeleton key={row} aria-hidden='true' className='h-40 w-full rounded-none motion-reduce:animate-none' />
          ))}
        </div>
      )}

      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={refreshReviews}
          isRetrying={isValidating}
        />
      )}

      {error && reviewPage && (
        <p role='status' className='text-sm'>These reviews may be out of date. Retry to see the latest changes.</p>
      )}

      {missingPage && (
        <div className='flex flex-col items-start gap-3'>
          <p role='status' className='text-sm'>There are no more reviews on this page.</p>
          <Button type='button' variant='outline' onClick={() => setPage(1)}>
            Back to the first page
          </Button>
        </div>
      )}

      {reviewPage && reviewPage.items.length > 0 && (
        <div className='flex flex-col gap-5'>
          {reviewPage.items.map((review) => (
            <ProfileReviewCard
              key={review.id}
              review={review}
              onEdit={() => setEditingReviewId(review.id)}
            />
          ))}
        </div>
      )}

      {reviewPage && !missingPage && reviewPage.total === 0 && (
        <div className='flex flex-col items-start gap-4 border border-gray-200 p-6 sm:p-8'>
          <MessageSquare aria-hidden='true' className='size-6 text-primary' strokeWidth={1.5} />

          <div className='flex flex-col gap-2'>
            <h3 className='text-base font-semibold'>You haven’t reviewed any pieces yet</h3>
            <p className='max-w-md text-sm leading-6'>
              Reviews are available for pieces from paid orders. Once you have written a review, you’ll find it here.
            </p>
          </div>

          <Button asChild className='h-11 rounded-none bg-secondary px-5 text-primary-foreground hover:bg-primary'>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}

      {reviewPage && !missingPage && reviewPage.total > 0 && (
        <ReviewPagination
          label='Your review pages'
          page={reviewPage.page}
          pageSize={reviewPage.page_size}
          total={reviewPage.total}
          disabled={isLoading}
          onPageChange={setPage}
        />
      )}

      {editingReview && (
        <ProfileReviewDialog
          key={editingReview.id}
          review={editingReview}
          onClose={() => setEditingReviewId(null)}
        />
      )}
    </section>
  )
}
