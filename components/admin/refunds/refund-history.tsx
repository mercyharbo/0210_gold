import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { refundLabels } from '@/lib/commerce/order-workflow'
import type { AdminOrder } from '@/types/admin-orders'

function eventLabel(kind: string) {
  const status = kind.slice('refund_'.length)
  return Object.hasOwn(refundLabels, status) ? refundLabels[status as keyof typeof refundLabels] : 'Refund update'
}

export function RefundHistory({ order }: { order: AdminOrder }) {
  const events = order.audit.filter(event => event.kind.startsWith('refund_'))
  const decision = order.acceptance

  return (
    <section className='flex min-w-0 flex-col gap-4 wrap-anywhere'>
      <h2 className='text-lg font-semibold'>Refund history</h2>
      <ol className='flex flex-col gap-5 text-sm'>
        {decision?.decision === 'declined' && (
          <li className='flex flex-col gap-2 border-l-2 border-primary/30 pl-4'>
            <h3 className='font-medium'>Order declined · Refund requested</h3>
            <p className='text-xs text-muted-foreground'>
              <time dateTime={decision.created_at}>{adminOrderDate(decision.created_at)}</time> · {decision.actor_id}
            </p>
            <p className='whitespace-pre-wrap'>{decision.note}</p>
          </li>
        )}
        {events.map(event => (
          <li key={event.id} className='flex flex-col gap-2 border-l-2 border-primary/30 pl-4'>
            <h3 className='font-medium'>{eventLabel(event.kind)}</h3>
            <p className='text-xs text-muted-foreground'>
              <time dateTime={event.created_at}>{adminOrderDate(event.created_at)}</time>
              {event.actor_id && ` · ${event.actor_id}`}
            </p>
          </li>
        ))}
      </ol>
      {!events.length && !decision && <p className='text-sm'>No refund history available.</p>}
    </section>
  )
}
