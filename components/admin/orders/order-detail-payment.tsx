import { StatusBadge } from '@/components/ui/status-badge'
import { accountOrderStatus } from '@/lib/commerce/account-orders'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOrder } from '@/types/admin-orders'

export function OrderDetailPayment({ order }: { order: AdminOrder }) {
  const status = accountOrderStatus(order)

  return (
    <section className='flex min-w-0 flex-col gap-5 border-b border-border py-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='text-base font-semibold'>Payment details</h2>
        <StatusBadge status={order.status} label={status.label} tone={status.tone} />
      </div>
      <dl className='flex flex-col gap-3 text-sm'>
        {([['Subtotal', order.subtotal], ['Delivery', order.delivery], ['Total', order.total]] as const).map(([label, value]) => (
          <div key={label} className='flex flex-wrap items-center justify-between gap-3'>
            <dt className={label === 'Total' ? 'font-semibold' : ''}>{label}</dt>
            <dd className='font-medium tabular-nums'>{formatServerMoney(value)}</dd>
          </div>
        ))}
      </dl>
      {order.status === 'payment_review' && <p className='text-sm text-warning'>This payment requires review. Delivery actions are unavailable.</p>}
      <p className='text-xs'>Bachs sandbox payment data.</p>
      {order.payment_attempts.length > 0 && (
        <details className='text-sm'>
          <summary className='w-fit cursor-pointer rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary'>Recorded payment sessions</summary>
          <ul className='flex flex-col gap-4 py-4'>
            {order.payment_attempts.map((attempt) => (
              <li key={attempt.id} className='flex min-w-0 flex-col gap-2 rounded-md border border-border p-3'>
                <p className='text-xs wrap-anywhere'>Reference: {attempt.id}</p>
                <StatusBadge status={attempt.status} label={{ initiating: 'Starting', pending: 'Pending', unknown: 'Outcome not confirmed', succeeded: 'Payment recorded', failed: 'Could not start', expired: 'Session expired' }[attempt.status]} />
                {attempt.checkout_id && <p className='text-xs wrap-anywhere'>Bachs reference: {attempt.checkout_id}</p>}
                <p className='text-xs'>Session window ended/ends {adminOrderDate(attempt.expires_at)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
