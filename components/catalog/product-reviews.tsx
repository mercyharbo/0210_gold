'use client'

import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import type { PublicProductReviews } from '@/types/reviews'
import { ProductReviewForm } from './product-review-form'

export function ProductReviews({ productId, productSlug, reviewResults, isLoading = false, errorMessage, onRetry, onPageChange }: {
  productId: string
  productSlug: string
  reviewResults?: PublicProductReviews
  isLoading?: boolean
  errorMessage?: string
  onRetry?: () => void
  onPageChange?: (page: number) => void
}) {
  return (
    <section aria-labelledby='product-reviews-heading' data-product-slug={productSlug} className='flex min-w-0 flex-col gap-6 border-t border-gray-200 pt-8'>
      <div className='flex flex-col gap-2'>
        <h2 id='product-reviews-heading' className='text-2xl font-semibold'>Customer reviews</h2>
        <p className='text-sm leading-6'>Read experiences from customers who purchased this piece.</p>
        {reviewResults && reviewResults.rating_count > 0 && reviewResults.average_rating !== null && (
          <p className='text-sm font-medium'>{reviewResults.average_rating} out of 5 · {reviewResults.rating_count} reviews</p>
        )}
      </div>
      {isLoading && !reviewResults && (
        <div role='status' aria-busy='true' className='flex flex-col gap-3'>
          <span className='sr-only'>Loading product reviews...</span>
          {[0, 1].map((row) => <Skeleton key={row} aria-hidden='true' className='h-28 w-full rounded-none motion-reduce:animate-none' />)}
        </div>
      )}
      <ApiFeedback error message={errorMessage} onRetry={onRetry} isRetrying={isLoading} />
      {!reviewResults && !isLoading && !errorMessage && (
        <p className='text-sm'>Reviews will appear here once this section is connected.</p>
      )}
      {reviewResults && reviewResults.items.length > 0 && (
        <div className='grid min-w-0 gap-4 md:grid-cols-2'>
          {reviewResults.items.map((review) => (
            <article key={review.id} className='flex min-w-0 flex-col gap-3 border border-gray-200 p-5'>
              <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
                <h3 className='wrap-anywhere font-medium'>{review.author_name}</h3>
                <time dateTime={review.created_at} className='text-xs'>{formatOrderDate(review.created_at)}</time>
              </div>
              <div role='img' aria-label={`${review.rating} out of 5 stars`} className='flex gap-1'>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Star key={rating} aria-hidden='true' className='size-4' fill={rating <= review.rating ? 'currentColor' : 'none'} />
                ))}
              </div>
              {review.verified_purchase && <p className='text-xs font-medium'>Verified purchase</p>}
              <p className='whitespace-pre-line wrap-anywhere text-sm leading-6'>{review.comment}</p>
            </article>
          ))}
        </div>
      )}
      {reviewResults?.total === 0 && !errorMessage && <p className='text-sm'>No reviews yet. Approved customer reviews will appear here.</p>}
      {reviewResults && reviewResults.total > 0 && (
        <nav aria-label='Product review pages' className='flex flex-wrap items-center justify-between gap-3'>
          <Button
            type='button'
            variant='outline'
            disabled={!onPageChange || isLoading || reviewResults.page <= 1}
            onClick={() => onPageChange?.(reviewResults.page - 1)}
            className='rounded-none'
          >
            Previous
          </Button>
          <p role='status' className='text-sm'>Page {reviewResults.page}</p>
          <Button
            type='button'
            variant='outline'
            disabled={!onPageChange || isLoading || reviewResults.page * reviewResults.page_size >= reviewResults.total}
            onClick={() => onPageChange?.(reviewResults.page + 1)}
            className='rounded-none'
          >
            Next
          </Button>
        </nav>
      )}
      <ProductReviewForm productId={productId} />
    </section>
  )
}
