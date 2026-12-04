import { fulfilmentLabels } from '@/lib/commerce/account-orders'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOrder } from '@/types/admin-orders'

export function OrderDetailHistory({ order }: { order: AdminOrder }) {
  return (
    <section className='flex min-w-0 flex-col gap-5 py-6'>
      <h2 className='text-base font-semibold'>Delivery history</h2>
      {order.fulfilment_history.length ? (
        <ol className='flex flex-col divide-y divide-border'>
          {order.fulfilment_history.map((event, index) => (
            <li key={`${event.created_at}-${index}`} className='flex min-w-0 flex-col gap-2 py-4 first:pt-0 text-sm'>
              <div className='flex flex-wrap justify-between gap-2'><span className='font-medium'>{fulfilmentLabels[event.status]}</span><time dateTime={event.created_at}>{adminOrderDate(event.created_at)}</time></div>
              <p className='text-xs wrap-anywhere'>Administrator reference: {event.actor_id}</p>
              {(event.carrier || event.tracking_reference) && <p className='text-xs wrap-anywhere'>{[event.carrier, event.tracking_reference].filter(Boolean).join(' · ')}</p>}
            </li>
          ))}
        </ol>
      ) : <p className='text-sm'>No delivery updates recorded yet.</p>}
      <details className='text-sm'>
        <summary className='w-fit cursor-pointer rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary'>Additional order audit</summary>
        <ul className='flex flex-col gap-3 py-4'>
          {order.audit.map((event) => (
            <li key={event.id} className='flex min-w-0 flex-col gap-1 rounded-md border border-border p-3 text-xs wrap-anywhere'>
              <p className='font-medium'>{event.kind.replaceAll('_', ' ')}</p>
              <time dateTime={event.created_at}>{adminOrderDate(event.created_at)}</time>
              {event.amount !== null && <p>{event.currency === 'NGN' ? formatServerMoney(event.amount) : `${event.amount} ${event.currency ?? '(currency unavailable)'}`}</p>}
              {event.charge_id && <p>Charge reference: {event.charge_id}</p>}
              {event.actor_id && <p>Administrator/customer reference: {event.actor_id}</p>}
              <p>Audit reference: {event.id}</p>
            </li>
          ))}
        </ul>
        {!order.audit.length && <p className='py-3'>No additional audit records.</p>}
        {order.review_reason && <p className='text-xs wrap-anywhere'>Review code: {order.review_reason}</p>}
      </details>
    </section>
  )
}
