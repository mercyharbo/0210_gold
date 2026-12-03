import { formatServerMoney } from '@/lib/commerce/money'
import type { CheckoutOrder } from '@/types/commerce'

const statusCopy = {
  awaiting_payment: [
    'Payment pending',
    'The server has not confirmed payment. Check the existing attempt before starting another.',
  ],
  paid: ['Payment confirmed', 'Your sandbox payment has been verified by the backend.'],
  cancelled: [
    'Order cancelled',
    'This unpaid order was cancelled. A provider return does not reverse cancellation.',
  ],
  expired: [
    'Order expired',
    'The unpaid stock reservation expired. Return to your bag and request a fresh quote.',
  ],
  payment_review: [
    'Payment needs review',
    'Contact support with your order reference. Do not start another payment for this order.',
  ],
} as const

export function PaymentStatusDetails({ order }: { order: CheckoutOrder }) {
  const copy = statusCopy[order.status]
  return (
    <>
      <div role='status' className='flex flex-col gap-3'>
        <h2 id='payment-result-heading' className='text-2xl font-medium'>
          {copy[0]}
        </h2>
        <p className='text-sm leading-6 text-gray-600'>{copy[1]}</p>
      </div>
      <dl className='flex flex-col gap-4 text-sm'>
        <div className='flex flex-wrap justify-between gap-3'>
          <dt>Order reference</dt>
          <dd className='wrap-anywhere'>{order.id}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-3'>
          <dt>Amount</dt>
          <dd>{formatServerMoney(order.total)}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-3'>
          <dt>Reservation expires</dt>
          <dd>{new Date(order.expires_at).toLocaleString('en-NG')}</dd>
        </div>
      </dl>
    </>
  )
}
