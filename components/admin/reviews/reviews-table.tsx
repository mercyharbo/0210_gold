import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiFeedback } from '@/components/ui/api-feedback'
import type { AdminReviewPage, ReviewFilter } from '@/types/admin-reviews'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { OrderItemImage } from '../orders/order-item-image'
import { CustomerInitials, AdminRecordPagination } from '../customer-review-shared'
import { ReviewActions } from './review-actions'
import { ReviewRating } from './review-rating'
import { ReviewsLoading } from './reviews-loading'

export function ReviewsTable({ data, isLoading, busy = false, error, status = 'all', hasFilters = false, onRetry, onPageChange }: {
  data?: AdminReviewPage; isLoading?: boolean; busy?: boolean; error?: string
  status?: ReviewFilter; hasFilters?: boolean; onRetry?: () => void; onPageChange: (page: number) => void
}) {
  if (!data && isLoading) {
    return <ReviewsLoading contentOnly />
  }

  const emptyMessage = data && data.total > 0 ? 'No reviews on this page. Use Previous to go back.'
    : hasFilters ? 'No reviews match these filters.' : status === 'all' ? 'No reviews yet.' : `No ${status} reviews.`

  return (
    <div className='flex min-w-0 flex-col gap-5' aria-busy={busy}>
      {error && (
        <div className='flex flex-col gap-2'>
          {data && <p className='text-sm'>The latest update failed. Previous results remain below.</p>}
          <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
        </div>
      )}
      {data && (data.items.length ? <div className='overflow-x-auto rounded-xl border border-border'>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Product</TableHead><TableHead>Customer</TableHead><TableHead>Review</TableHead>
            <TableHead>Submitted</TableHead><TableHead>Status</TableHead><TableHead><span className='sr-only'>Actions</span></TableHead>
          </TableRow></TableHeader>
          <TableBody>{data.items.map((review) => (
            <TableRow key={review.id}>
              <TableCell><div className='flex w-60 items-center gap-3 whitespace-normal'>
                <OrderItemImage url={review.product?.image_url} alt={review.product?.image_alt} name={review.product?.name || 'Product unavailable'} />
                <span className='min-w-0 text-sm font-medium wrap-anywhere'>{review.product?.name || 'Product unavailable'}</span>
              </div></TableCell>
              <TableCell><div className='flex w-52 items-center gap-3 whitespace-normal'>
                <CustomerInitials name={review.customer?.name || ''} />
                <div className='flex min-w-0 flex-col gap-1'><p className='font-medium wrap-anywhere'>{review.customer?.name || 'Name unavailable'}</p>
                  <p className='text-xs wrap-anywhere'>{review.customer?.email || review.customer_id}</p></div>
              </div></TableCell>
              <TableCell><div className='flex w-64 flex-col gap-2 whitespace-normal'>
                <ReviewRating rating={review.rating} /><p className='line-clamp-2 text-sm wrap-anywhere'>{review.comment}</p>
                <span className='text-xs text-muted-foreground'>Verified purchase</span>
              </div></TableCell>
              <TableCell>{formatOrderDate(review.created_at)}</TableCell>
              <TableCell><StatusBadge status={review.status} /></TableCell>
              <TableCell><ReviewActions reviewId={review.id} productName={review.product?.name} /></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </div> : <p className='rounded-xl border border-dashed border-border p-8 text-center text-sm'>{emptyMessage}</p>)}
      {data && (
        <AdminRecordPagination
          label='Review pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={onPageChange}
        />
      )}
    </div>
  )
}
