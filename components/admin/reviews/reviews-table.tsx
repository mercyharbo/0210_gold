import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiFeedback } from '@/components/ui/api-feedback'
import type { AdminReviewPage, ReviewFilter } from '@/types/admin-reviews'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { OrderItemImage } from '../orders/order-item-image'
import { CustomerInitials, AdminRecordPagination } from '../customer-review-shared'
import { useReviewPermissions } from '@/hooks/use-review-permissions'
import { ReviewCheckbox, ReviewSelection } from './review-selection'
import { ReviewActions } from './review-actions'
import { ReviewRating } from './review-rating'
import { ReviewsLoading } from './reviews-loading'

export function ReviewsTable({ data, isLoading, busy = false, error, status = 'all', hasFilters = false, onRetry, onPageChange }: {
  data?: AdminReviewPage; isLoading?: boolean; busy?: boolean; error?: string
  status?: ReviewFilter; hasFilters?: boolean; onRetry?: () => void; onPageChange: (page: number) => void
}) {
  const { canModerate } = useReviewPermissions()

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
      {data && (data.items.length ? (
        <>
          {canModerate && <ReviewSelection items={data.items} />}
          <Table className='table-fixed'>
            <TableHeader className='hidden @4xl:table-header-group'>
              <TableRow>
                <TableHead scope='col'>Review</TableHead>
                <TableHead scope='col' className='hidden w-52 @4xl:table-cell'>Customer</TableHead>
                <TableHead scope='col' className='hidden w-36 @4xl:table-cell'>Submitted</TableHead>
                <TableHead scope='col' className='w-14'><span className='sr-only'>Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map(review => (
                <TableRow key={review.id}>
                  <TableCell className='px-1 py-4 whitespace-normal'>
                    <div className='flex min-w-0 items-start gap-3'>
                      {canModerate && <ReviewCheckbox review={review} />}
                      <div className='flex min-w-0 flex-1 flex-col gap-2'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <OrderItemImage
                            url={review.product?.image_url}
                            alt={review.product?.image_alt}
                            name={review.product?.name || 'Product unavailable'}
                          />
                          <span className='font-medium wrap-anywhere'>{review.product?.name || 'Product unavailable'}</span>
                        </div>
                        <div className='flex flex-wrap items-center gap-2'>
                          <ReviewRating rating={review.rating} />
                          <StatusBadge status={review.status} />
                          <span className='text-xs text-muted-foreground'>Verified purchase</span>
                        </div>
                        <p className='line-clamp-2 wrap-anywhere'>{review.comment}</p>
                        <p className='text-xs text-muted-foreground wrap-anywhere @4xl:hidden'>
                          {review.customer?.name || review.customer?.email || 'Customer'} · {formatOrderDate(review.created_at)}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='hidden whitespace-normal @4xl:table-cell'>
                    <div className='flex min-w-0 items-center gap-2'>
                      <CustomerInitials name={review.customer?.name || ''} />
                      <div className='min-w-0 wrap-anywhere'>
                        <p className='font-medium'>{review.customer?.name || 'Name unavailable'}</p>
                        <p className='text-xs'>{review.customer?.email || review.customer_id}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='hidden @4xl:table-cell'>{formatOrderDate(review.created_at)}</TableCell>
                  <TableCell className='w-14'>
                    <ReviewActions reviewId={review.id} productName={review.product?.name} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      ) : <p className='rounded-xl border border-dashed border-border p-8 text-center text-sm'>{emptyMessage}</p>)}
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
