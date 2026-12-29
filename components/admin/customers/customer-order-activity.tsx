import { fulfilmentLabels } from '@/lib/commerce/account-orders'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { acceptanceLabels } from '@/lib/commerce/order-workflow'
import type { AdminOrder } from '@/types/admin-orders'

function activityLabel(kind: string) {
  switch (kind) {
    case 'payment_received': return 'Payment received'
    case 'customer_cancelled': return 'Cancelled by customer'
    case 'refund_requested': return 'Refund requested'
    case 'refund_confirmed': return 'Refund sent'
    default: return null
  }
}

function orderActivity(order: AdminOrder) {
  const events = [{ date: order.created_at, label: 'Order placed' }]

  for (const entry of order.audit) {
    const label = activityLabel(entry.kind)
    if (label) {
      events.push({ date: entry.created_at, label })
    }
  }

  if (order.acceptance) {
    const { created_at, decision } = order.acceptance
    events.push({ date: created_at, label: acceptanceLabels[decision] })
  }

  for (const transition of order.fulfilment_history) {
    events.push({ date: transition.created_at, label: fulfilmentLabels[transition.status] })
  }

  return events.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
}

export function CustomerOrderActivity({ order }: { order: AdminOrder }) {
  return (
    <details className='text-sm'>
      <summary className='w-fit cursor-pointer rounded-sm py-2 font-medium text-primary hover:underline focus-visible:outline-2'>
        Order activity
        <span className='sr-only'> for order {order.id}</span>
      </summary>
      <ol className='flex flex-col gap-3 border-l pl-3 text-xs'>
        {orderActivity(order).map(({ date, label }, index) => (
          <li key={index} className='flex flex-col gap-1'>
            <span className='font-medium'>{label}</span>
            <time dateTime={date} className='text-muted-foreground'>{adminOrderDate(date)} WAT</time>
          </li>
        ))}
      </ol>
    </details>
  )
}
