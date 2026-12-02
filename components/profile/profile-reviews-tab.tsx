'use client'

import { MessageSquare, Star } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import type { ProfileReview } from '@/types/reviews'

import { ProfileReviewDialog } from './profile-review-dialog'

export function ProfileReviewsTab({ reviews = [] }: { reviews?: ProfileReview[] }) {
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const editingReview = reviews.find((review) => review.id === editingReviewId)

  return (
    <section aria-labelledby='reviews-heading' className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <h2 id='reviews-heading' className='text-xl font-medium'>My reviews</h2>
        <p className='text-sm leading-6 text-gray-600'>
          Share your experience with pieces you have purchased. New and edited reviews are published after approval.
        </p>
      </div>

      {reviews.length > 0 ? (
        <div className='flex flex-col gap-5'>
          <p id='review-actions-unavailable' className='text-sm text-gray-600'>
            Saving changes and deleting reviews are currently unavailable.
          </p>

          {reviews.map((review) => (
            <article key={review.id} className='flex min-w-0 flex-col gap-4 border border-gray-200 p-5 sm:p-6'>
              <div className='flex flex-wrap items-start justify-between gap-3'>
                <div className='flex min-w-0 flex-col gap-2'>
                  <h3 className='break-words text-sm font-medium'>
                    {review.product ? (
                      <Link href={`/products/${review.product.slug}`} className='hover:text-primary'>
                        {review.product.name}
                      </Link>
                    ) : 'Product review'}
                  </h3>

                  <time dateTime={review.created_at} className='text-xs text-gray-600'>
                    {new Date(review.created_at).toLocaleDateString('en-NG', {
                      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos',
                    })}
                  </time>
                </div>

                <StatusBadge status={review.status} />
              </div>

              <div role='img' aria-label={`${review.rating} out of 5 stars`} className='flex gap-1'>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Star key={rating} aria-hidden='true' className='size-4' fill={rating <= review.rating ? 'currentColor' : 'none'} />
                ))}
              </div>

              <p className='whitespace-pre-line break-words text-sm leading-7 text-gray-600'>{review.comment}</p>

              <div className='flex flex-wrap gap-3'>
                <Button type='button' variant='outline' onClick={() => setEditingReviewId(review.id)} className='rounded-none'>
                  Edit review
                </Button>
                <Button type='button' variant='outline' disabled aria-describedby='review-actions-unavailable' className='rounded-none'>
                  Delete review
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className='flex flex-col items-start gap-4 border border-gray-200 p-6 sm:p-8'>
          <MessageSquare aria-hidden='true' className='size-6 text-primary' strokeWidth={1.5} />

          <div className='flex flex-col gap-2'>
            <h3 className='text-base font-semibold'>You haven’t reviewed any pieces yet</h3>
            <p className='max-w-md text-sm leading-6 text-gray-600'>
              Reviews are available for pieces from paid orders. Once you have written a review, you’ll find it here.
            </p>
          </div>

          <Button asChild className='h-11 rounded-none bg-secondary px-5 text-primary-foreground hover:bg-primary'>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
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
