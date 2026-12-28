import Link from 'next/link'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { formatServerMoney } from '@/lib/commerce/money'
import { refundLabels } from '@/lib/commerce/order-workflow'
import type { AdminOrder } from '@/types/admin-orders'

const guidance = {
  requested: 'Awaiting submission.',
  submitting: 'Awaiting verification. Avoid a second submission.',
  processing: 'Awaiting confirmation from Bachs.',
  failed: 'Review the failed attempt before retrying.',
  review: 'Check the original attempt with Bachs.',
  manual: 'Keep open until repayment is independently verified.',
  confirmed: 'Bachs confirmed the full refund.',
} satisfies Record<keyof typeof refundLabels, string>

export function RefundList({ orders }: { orders: AdminOrder[] }) {
  return (
    <ul aria-label='Refund cases' className='divide-y divide-border'>
      {orders.map(order => {
        const status = order.refund_status
        const requested = order.acceptance?.created_at

        return (
          <li
            key={order.id}
            className='grid min-w-0 items-start gap-4 p-5 text-sm wrap-anywhere @lg:grid-cols-2 @5xl:grid-cols-4'
          >
            <div className='flex min-w-0 flex-col gap-1'>
              <Link
                href={`/admin/orders/${order.id}`}
                className='w-fit rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2'
              >
                Order {order.id}
              </Link>
              <time dateTime={requested ?? order.created_at} className='text-xs text-muted-foreground'>
                {requested ? 'Requested' : 'Ordered'} {adminOrderDate(requested ?? order.created_at)} WAT
              </time>
            </div>
            <div className='flex min-w-0 flex-col gap-1'>
              <span className='font-medium'>{order.shipping.name}</span>
              <span className='text-xs text-muted-foreground'>{order.customer_email}</span>
            </div>
            <div className='flex flex-col gap-1'>
              <span className='text-xs text-muted-foreground'>Full refund including delivery</span>
              <span className='font-semibold tabular-nums'>{formatServerMoney(order.total)}</span>
            </div>
            <div className='flex flex-col gap-1'>
              <span className='font-medium'>{status ? refundLabels[status] : 'Status unavailable'}</span>
              <span className='text-xs leading-5 text-muted-foreground'>
                {status ? guidance[status] : 'Review the order record.'}
              </span>
              {status && (
                <Link
                  href={`/admin/orders/${order.id}/refund`}
                  aria-label={`View refund for order ${order.id}`}
                  className='w-fit rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2'
                >
                  View refund
                </Link>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
