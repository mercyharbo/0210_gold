import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useReviewPermissions } from '@/hooks/use-review-permissions'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import type { AdminReview } from '@/types/admin-reviews'

export function ReviewSelection({ items }: { items: AdminReview[] }) {
  const { approve, reject } = useReviewPermissions()
  const { checkedIds, setCheckedIds, setModeration } = useStoreAdminReviews()
  const visible = items.filter(item => checkedIds.includes(item.id))
  const count = visible.length
  const changed = count !== checkedIds.length

  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <label className='flex min-h-10 cursor-pointer items-center gap-2 text-sm'>
        <Checkbox
          checked={count === items.length ? true : count ? 'indeterminate' : false}
          onCheckedChange={checked => setCheckedIds(checked ? items.map(item => item.id) : [])}
        />
        Select page
      </label>
      {changed ? (
        <div role='status' className='flex flex-wrap items-center gap-2 text-sm'>
          Reviews changed. Select the reviews again.
          <Button variant='outline' onClick={() => setCheckedIds([])}>Clear selection</Button>
        </div>
      ) : count > 0 && (
        <div className='flex flex-wrap items-center gap-2'>
          <span role='status' className='text-sm'>{count} selected</span>
          {approve && (
            <Button className='h-10' onClick={() => setModeration({ id: null, status: 'approved' })}>
              Approve selected
            </Button>
          )}
          {reject && (
            <Button variant='outline' className='h-10' onClick={() => setModeration({ id: null, status: 'rejected' })}>
              Reject selected
            </Button>
          )}
          <Button variant='ghost' className='h-10' onClick={() => setCheckedIds([])}>Clear selection</Button>
        </div>
      )}
    </div>
  )
}

export function ReviewCheckbox({ review }: { review: AdminReview }) {
  const { checkedIds, setCheckedIds } = useStoreAdminReviews()

  return (
    <Checkbox
      aria-label={`Select review by ${review.customer?.name || review.customer_id} for ${review.product?.name || review.product_id}`}
      checked={checkedIds.includes(review.id)}
      onCheckedChange={checked => setCheckedIds(
        checked ? [...checkedIds, review.id] : checkedIds.filter(id => id !== review.id),
      )}
    />
  )
}
