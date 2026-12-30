import { formatOrderTimestamp, fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AccountOrder } from '@/types/account'
import { Check } from 'lucide-react'

const stages: AccountOrder['fulfilment_status'][] = ['unfulfilled', 'processing', 'shipped', 'delivered']

export function OrderTrackingProgress({ order }: { order: AccountOrder }) {
  if (order.status !== 'paid') {
    return null
  }

  const currentIndex = stages.indexOf(order.fulfilment_status)

  return (
    <section aria-label='Delivery progress' className='flex min-w-0 flex-col gap-3'>
      <h3 className='text-sm font-semibold'>Delivery progress</h3>
      <ol className='grid min-w-0 grid-cols-2 gap-2'>
        {stages.map((stage, index) => {
          const current = index === currentIndex
          const completed = index < currentIndex || (current && stage === 'delivered')

          return (
            <li
              key={stage}
              aria-current={current ? 'step' : undefined}
              className={`flex min-w-0 items-start gap-2 wrap-anywhere border px-3 py-2 text-xs leading-5 ${
                completed
                  ? 'border-success/30 bg-success/10 text-success'
                  : current
                    ? 'border-primary bg-primary font-medium text-primary-foreground'
                    : 'border-border bg-gray-50'
              }`}
            >
              {completed && <Check aria-hidden='true' className='size-4 shrink-0' />}
              <span className='sr-only'>{completed ? 'Completed: ' : current ? 'Current: ' : 'Upcoming: '}</span>
              <span>{fulfilmentLabels[stage]}</span>
            </li>
          )
        })}
      </ol>
      {(order.carrier || order.tracking_reference) && (
        <div className='flex flex-col gap-1 border border-gray-200 bg-gray-50 p-3 text-xs wrap-anywhere'>
          {order.carrier && <p>Carrier: {order.carrier}</p>}
          {order.tracking_reference && <p>Tracking reference: {order.tracking_reference}</p>}
        </div>
      )}
      {order.fulfilment_history.length > 0 && (
        <div className='flex flex-col gap-2'>
          <h4 className='text-sm font-medium'>Delivery updates</h4>
          <ol aria-label='Delivery updates' className='flex flex-col divide-y divide-gray-200 text-xs'>
            {order.fulfilment_history.map((event, index) => (
              <li key={index} className='flex flex-wrap justify-between gap-2 py-2'>
                <span>{fulfilmentLabels[event.status]}</span>
                <time dateTime={event.created_at}>{formatOrderTimestamp(event.created_at)}</time>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
