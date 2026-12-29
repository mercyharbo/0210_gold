'use client'

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { StatusBadge } from '@/components/ui/status-badge'
import { Button } from '@/components/ui/button'
import type { AdminReview } from '@/types/admin-reviews'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { useReviewPermissions } from '@/hooks/use-review-permissions'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import { ReviewRating } from './review-rating'

export function ReviewDetailSheet({ review }: { review?: AdminReview }) {
  const { approve, reject } = useReviewPermissions()
  const { selectedId, setSelectedId, setModeration } = useStoreAdminReviews()

  function decide(status: 'approved' | 'rejected') {
    if (review) {
      setSelectedId(null)
      setModeration({ id: review.id, status })
    }
  }

  return (
    <Sheet open={Boolean(selectedId)} onOpenChange={(open) => { if (!open) setSelectedId(null) }}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-xl'>
        <SheetHeader><SheetTitle>Review details</SheetTitle><SheetDescription>Private moderation information stays within administration.</SheetDescription></SheetHeader>
        {review ? <div className='flex flex-col gap-6 px-4 pb-6'>
          <div className='flex flex-wrap items-center gap-3'><ReviewRating rating={review.rating} /><StatusBadge status={review.status} /></div>
          <div className='flex flex-col gap-2'><h3 className='font-semibold wrap-anywhere'>{review.product?.name || 'Product unavailable'}</h3>
            <p className='text-sm wrap-anywhere'>{review.customer?.name || 'Name unavailable'} · {review.customer?.email || review.customer_id}</p></div>
          <p className='text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere'>{review.comment}</p>
          <dl className='grid gap-5 text-sm'>
            {[
              ['Review reference', review.id], ['Product reference', review.product_id], ['Customer reference', review.customer_id],
              ['Submitted', formatOrderDate(review.created_at)], ['Last updated', formatOrderDate(review.updated_at)],
              ['Purchase', 'Verified purchase'], ['Moderator reference', review.moderated_by || 'Not moderated'],
              ['Private moderation note', review.moderation_note || 'No note recorded'],
            ].map(([label, value]) => <div key={label} className='flex flex-col gap-1'>
              <dt className='font-medium'>{label}</dt><dd className='whitespace-pre-wrap wrap-anywhere'>{value}</dd>
            </div>)}
          </dl>
          <div className='flex flex-wrap gap-3'>
            {approve && <Button onClick={() => decide('approved')}>Approve</Button>}
            {reject && <Button variant='outline' onClick={() => decide('rejected')}>Reject</Button>}
          </div>
        </div> : <p className='px-4 text-sm'>This review is no longer on the current page. Close this panel and refresh the list.</p>}
      </SheetContent>
    </Sheet>
  )
}
