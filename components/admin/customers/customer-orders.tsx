import Link from 'next/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { accountOrderStatus, formatOrderDate, fulfilmentLabels } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import type { CustomerOrderRow } from '@/types/admin-customers'
import { AdminRecordPagination } from '../customer-review-shared'

type CustomerOrdersPage = { items: CustomerOrderRow[]; total: number; page: number; page_size: number }

export function CustomerOrders({ data, isLoading, busy = false, error, onRetry, onPageChange }: {
  data?: CustomerOrdersPage; isLoading?: boolean; busy?: boolean; error?: string
  onRetry?: () => void; onPageChange: (page: number) => void
}) {
  return (
    <section className='flex min-w-0 flex-col gap-5 rounded-xl border border-border p-5' aria-labelledby='customer-orders-title'>
      <h2 id='customer-orders-title' className='text-base font-semibold'>Order history</h2>
      {error && data && <p className='text-sm'>The latest update failed. Previous orders remain below.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
      {!data && isLoading && <div role='status' aria-busy='true' className='flex flex-col gap-3 motion-reduce:[&_*]:animate-none'>
        <span className='sr-only'>Loading customer orders</span>
        {[1, 2, 3].map((row) => <Skeleton key={row} aria-hidden='true' className='h-14 w-full' />)}
      </div>}
      {data && (data.items.length ? (
        <Table>
          <TableHeader><TableRow>
            <TableHead>Reference</TableHead><TableHead>Placed</TableHead>
            <TableHead>Payment</TableHead><TableHead>Delivery</TableHead><TableHead className='text-right'>Total</TableHead>
          </TableRow></TableHeader>
          <TableBody>{data.items.map((order) => {
            const payment = accountOrderStatus(order)

            return <TableRow key={order.id}>
              <TableCell className='max-w-60 whitespace-normal wrap-anywhere'>
                <Link href={`/admin/orders/${encodeURIComponent(order.id)}`} className='underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring'>{order.id}</Link>
              </TableCell>
              <TableCell>{formatOrderDate(order.created_at)}</TableCell>
              <TableCell><StatusBadge status={order.status} label={payment.label} tone={payment.tone} /></TableCell>
              <TableCell>{order.status === 'paid' ? <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} /> : 'Not started'}</TableCell>
              <TableCell className='text-right font-medium tabular-nums'>{formatServerMoney(order.total)}</TableCell>
            </TableRow>
          })}</TableBody>
        </Table>
      ) : <p className='py-8 text-center text-sm'>
        {data.total > 0 ? 'No orders on this page. Use Previous to go back.' : 'This customer has no account orders.'}
      </p>)}
      {data && (
        <AdminRecordPagination
          label='Customer order pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={onPageChange}
        />
      )}
    </section>
  )
}
