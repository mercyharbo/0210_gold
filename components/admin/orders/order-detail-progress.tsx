import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { workflowSummary } from '@/lib/commerce/order-workflow'
import { fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AdminOrder } from '@/types/admin-orders'

const stages: AdminOrder['fulfilment_status'][] = ['unfulfilled', 'processing', 'shipped', 'delivered']

export function OrderDetailProgress({ order }: { order: AdminOrder }) {
  const workflow = workflowSummary(order)
  const record = order.acceptance
  const current = stages.indexOf(order.fulfilment_status)

  return (
    <section aria-label='Delivery progress' className='flex min-w-0 flex-col gap-4 rounded-lg border border-primary/20 bg-primary/5 p-5'>
      {order.status === 'paid' && (
        <div className='flex flex-col gap-2 text-sm wrap-anywhere print:hidden'>
          <h2 className='font-semibold'>Order decision · {workflow.decision}</h2>
          {record && (
            <>
              <p className='text-xs'>
                Recorded by {record.actor_id} · <time dateTime={record.created_at}>{adminOrderDate(record.created_at)}</time>
              </p>
              <p className='whitespace-pre-wrap'>Private note: {record.note}</p>
            </>
          )}
          {workflow.supplier && <p>Supplier progress: {workflow.supplier}</p>}
          {workflow.refund && <p>Refund: {workflow.refund}</p>}
          {order.acceptance_status === 'pending' && <p>Confirm availability of every item before accepting this order.</p>}
          {order.acceptance_status === 'declined' && <p>Delivery stopped because the order was declined.</p>}
          {current === 1 && workflow.supplier && order.procurement_status !== 'packaged' && (
            <p>Dispatch is available after all supplier items have been inspected and packaged.</p>
          )}
        </div>
      )}
      {workflow.canFulfil && (
        <ol className='grid min-w-0 grid-cols-2 gap-4 lg:grid-cols-4'>
          {stages.map((stage, index) => (
            <li key={stage} aria-current={index === current ? 'step' : undefined} className='flex min-w-0 flex-col gap-3 text-xs leading-5 wrap-anywhere'>
              <span className={index === current ? 'font-semibold' : ''}>{fulfilmentLabels[stage]}</span>
              <span aria-hidden='true' className={`h-1 rounded-full ${index <= current ? 'bg-primary' : 'bg-gray-200'}`} />
            </li>
          ))}
        </ol>
      )}
      {order.status !== 'paid' && <p className='text-sm'>Delivery actions require confirmed payment.</p>}
      {(order.carrier || order.tracking_reference) && (
        <dl className='flex flex-col gap-2 border-t border-border pt-4 text-sm wrap-anywhere'>
          {order.carrier && <div><dt className='font-medium'>Carrier</dt><dd>{order.carrier}</dd></div>}
          {order.tracking_reference && <div><dt className='font-medium'>Tracking reference</dt><dd>{order.tracking_reference}</dd></div>}
        </dl>
      )}
    </section>
  )
}
