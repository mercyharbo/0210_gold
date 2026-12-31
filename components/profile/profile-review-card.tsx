import { Star } from 'lucide-react'

import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import type { ProfileReview } from '@/types/reviews'
import { ProfileReviewDelete } from './profile-review-delete'

function moderationMessage(review: ProfileReview) {
  if (review.status === 'rejected') {
    return 'This review wasn’t published. You can edit it and submit it again for approval.'
  }

  if (review.status === 'pending') {
    return 'Your review is waiting for approval. Only you and the moderation team can see it.'
  }

  return review.product
    ? 'Your review is visible on the product page.'
    : 'Your review is approved, but the product page is unavailable.'
}

export function ProfileReviewCard({ review, onEdit }: { review: ProfileReview; onEdit: () => void }) {
  return (
    <article className='flex min-w-0 flex-col gap-4 border border-gray-200 p-5 sm:p-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-col gap-2'>
          <h3 className='wrap-anywhere text-sm font-medium'>
            {review.product ? (
              <Link href={`/products/${review.product.slug}`} className='underline underline-offset-4 hover:text-primary focus-visible:outline-2'>
                {review.product.name}
              </Link>
            ) : 'Product no longer listed'}
          </h3>

          <time dateTime={review.created_at} className='text-xs'>
            Submitted{' '}
            {new Date(review.created_at).toLocaleDateString('en-NG', {
              day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos',
            })}
          </time>
        </div>

        <StatusBadge status={review.status} />
      </div>

      <p className='text-sm leading-6 text-gray-700'>{moderationMessage(review)}</p>

      <div role='img' aria-label={`${review.rating} out of 5 stars`} className='flex gap-1'>
        {[1, 2, 3, 4, 5].map((rating) => (
          <Star key={rating} aria-hidden='true' className='size-4' fill={rating <= review.rating ? 'currentColor' : 'none'} />
        ))}
      </div>

      <p className='whitespace-pre-line wrap-anywhere text-sm leading-7'>{review.comment}</p>

      <div className='flex flex-wrap gap-3'>
        <Button type='button' variant='outline' onClick={onEdit} className='rounded-none'>
          Edit review
        </Button>
        <ProfileReviewDelete productId={review.product_id} />
      </div>
    </article>
  )
}
