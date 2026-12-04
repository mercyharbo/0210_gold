import { fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AdminOrder } from '@/types/admin-orders'

const stages: AdminOrder['fulfilment_status'][] = ['unfulfilled', 'processing', 'shipped', 'delivered']

export function OrderDetailProgress({ order }: { order: AdminOrder }) {
  const current = stages.indexOf(order.fulfilment_status)

  return (
    <section aria-label='Delivery progress' className='flex min-w-0 flex-col gap-4 rounded-lg border border-primary/20 bg-primary/5 p-5'>
      {order.status === 'paid' ? (
        <ol className='grid min-w-0 grid-cols-2 gap-4 lg:grid-cols-4'>
          {stages.map((stage, index) => (
            <li key={stage} aria-current={index === current ? 'step' : undefined} className='flex min-w-0 flex-col gap-3 text-xs leading-5 wrap-anywhere'>
              <span className={index === current ? 'font-semibold' : ''}>{fulfilmentLabels[stage]}</span>
              <span aria-hidden='true' className={`h-1 rounded-full ${index <= current ? 'bg-primary' : 'bg-gray-200'}`} />
            </li>
          ))}
        </ol>
      ) : <p className='text-sm'>Delivery actions are unavailable until payment is confirmed.</p>}
      {(order.carrier || order.tracking_reference) && (
        <dl className='flex flex-col gap-2 border-t border-border pt-4 text-sm wrap-anywhere'>
          {order.carrier && <div><dt className='font-medium'>Carrier</dt><dd>{order.carrier}</dd></div>}
          {order.tracking_reference && <div><dt className='font-medium'>Tracking reference</dt><dd>{order.tracking_reference}</dd></div>}
        </dl>
      )}
    </section>
  )
}
