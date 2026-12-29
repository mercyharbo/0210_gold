import { PackageOpen } from 'lucide-react'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { AdminOrderPage } from '@/types/admin-orders'
import { AdminRecordPagination } from '../customer-review-shared'
import { CustomerOrderTable } from './customer-order-table'

type Props = {
  canOpenOrder: boolean
  data?: AdminOrderPage
  isLoading?: boolean
  busy?: boolean
  error?: string
  onRetry: () => void
  onPageChange: (page: number) => void
}

export function CustomerOrders({ canOpenOrder, data, isLoading, busy, error, onRetry, onPageChange }: Props) {
  return (
    <section aria-labelledby='customer-orders-title' aria-busy={busy} className='flex min-w-0 flex-col gap-4'>
      <h2 id='customer-orders-title' className='text-lg font-semibold'>Order history</h2>
      {error && data && <p className='text-sm'>The latest update failed. Previous orders remain below.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
      {!data && isLoading && (
        <div role='status' className='flex flex-col gap-3 motion-reduce:[&_*]:animate-none'>
          <span className='sr-only'>Loading customer orders</span>
          {[1, 2, 3].map((row) => <Skeleton key={row} aria-hidden='true' className='h-20 w-full' />)}
        </div>
      )}
      {data && data.items.length > 0 && (
        <>
          <CustomerOrderTable orders={data.items} canOpenOrder={canOpenOrder} />
          {data.total > data.page_size && (
            <AdminRecordPagination
              label='Customer order pages'
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              disabled={busy}
              onPageChange={onPageChange}
            />
          )}
        </>
      )}
      {data && !data.items.length && (
        <div role='status' className='flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center text-sm'>
          <PackageOpen aria-hidden='true' className='size-7 text-foreground/60' />
          {data.page > 1 ? (
            <>
              <p>There are no orders on this page.</p>
              <Button variant='outline' className='h-11' onClick={() => onPageChange(1)}>
                Return to first page
              </Button>
            </>
          ) : (
            <p>This customer has no account orders yet.</p>
          )}
        </div>
      )}
    </section>
  )
}
