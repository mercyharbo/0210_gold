import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatServerMoney } from '@/lib/commerce/money'
import { fulfilmentLabels } from '@/lib/commerce/account-orders'
import { acceptanceLabels } from '@/lib/commerce/order-workflow'
import type { AdminOverview } from '@/types/admin-overview'
import { StatusBadge } from '@/components/ui/status-badge'
import Link from 'next/link'

const statusLabels = {
  paid: 'Payment confirmed',
  awaiting_payment: 'Awaiting payment',
  payment_review: 'Payment needs review',
  cancelled: 'Cancelled',
  expired: 'Payment window closed',
}

export function OverviewOrders({ orders, canView }: { orders: AdminOverview['recent_orders']; canView: boolean }) {
  return (
    <section aria-labelledby='recent-orders-title' className='flex h-112 min-h-0 min-w-0 flex-col gap-5 rounded-xl border border-border bg-background p-5 sm:p-6'>
      <div className='flex flex-col gap-1'>
        <h2 id='recent-orders-title' className='text-base font-semibold'>Recent orders</h2>
        <p className='text-sm'>The latest orders placed in this period.</p>
      </div>
      <div
        role='region'
        aria-label='Recent orders'
        tabIndex={0}
        className='@container scrollbar-hide min-h-0 flex-1 overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        {orders.length ? (
        <Table className='block w-full @3xl:table'>
          <TableHeader className='hidden bg-gray-50 @3xl:table-header-group'>
            <TableRow>
              <TableHead>Order reference</TableHead><TableHead>Customer</TableHead>
              <TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className='block @3xl:table-row-group'>
            {orders.map((order) => {
              const label = statusLabels[order.status]
              const blocked = order.acceptance_status === 'pending' || order.acceptance_status === 'declined'

              return (
                <TableRow key={order.id} className='grid min-w-0 py-2 @md:grid-cols-2 @3xl:table-row'>
                  <TableCell className='min-w-0 whitespace-normal wrap-anywhere @3xl:max-w-48 @3xl:py-4'>
                    {canView ? (
                      <Link
                        href={`/admin/orders/${encodeURIComponent(order.id)}`}
                        className='rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
                      >
                        {order.id}
                      </Link>
                    ) : order.id}
                  </TableCell>
                  <TableCell className='min-w-0 whitespace-normal wrap-anywhere @3xl:max-w-48'>
                    <div className='flex flex-col gap-1'>
                      <span className='font-medium'>{order.recipient_name}</span>
                      <span className='text-xs'>{order.checkout_type === 'guest' ? 'Guest checkout' : 'Account checkout'}</span>
                    </div>
                  </TableCell>
                  <TableCell>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'Africa/Lagos' }).format(new Date(order.created_at))}</TableCell>
                  <TableCell className='font-medium whitespace-normal tabular-nums wrap-anywhere'>{formatServerMoney(order.total)}</TableCell>
                  <TableCell>
                    <div className='flex flex-col items-start gap-2'>
                      <StatusBadge status={order.status} label={label} />
                      {order.status === 'paid' && (blocked ? (
                        <StatusBadge status={order.acceptance_status} label={acceptanceLabels[order.acceptance_status]} />
                      ) : (
                        <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} />
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        ) : <p className='py-6 text-sm'>No orders placed in this period.</p>}
      </div>
    </section>
  )
}
