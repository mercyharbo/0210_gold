import { CircleCheck, CircleX, Clock3, TriangleAlert } from 'lucide-react'
import { formatServerMoney } from '@/lib/commerce/money'
import { paymentPresentation } from '@/lib/commerce/payment-status'
import type { CheckoutOrder } from '@/types/commerce'

export function PaymentStatusDetails({
  order,
  polling = false,
}: {
  order: CheckoutOrder
  polling?: boolean
}) {
  const status = paymentPresentation(order, polling)
  const Icon =
    status.kind === 'paid'
      ? CircleCheck
      : status.kind === 'pending'
        ? Clock3
        : status.tone === 'warning'
          ? TriangleAlert
          : CircleX

  return (
    <>
      <div role='status' aria-live='polite' aria-atomic='true' className='flex flex-col gap-4'>
        <Icon
          aria-hidden='true'
          className={`size-10 ${status.tone === 'success' ? 'text-success' : status.tone === 'warning' ? 'text-warning' : 'text-destructive'}`}
        />
        <h2
          id='payment-result-heading'
          className={`text-2xl font-semibold leading-tight ${status.tone === 'success' ? 'text-success' : status.tone === 'warning' ? 'text-warning' : 'text-destructive'}`}
        >
          {status.title}
        </h2>
        <p className='text-sm leading-6'>{status.message}</p>
      </div>
      <dl className='flex flex-col gap-5 border-y border-border py-6 text-sm'>
        <div className='flex flex-col gap-2 sm:flex-row sm:justify-between sm:gap-5'>
          <dt className='font-medium'>Order reference</dt>
          <dd className='min-w-0 wrap-anywhere'>{order.id}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-3'>
          <dt className='font-medium'>Amount</dt>
          <dd className='min-w-0 wrap-anywhere text-lg font-semibold'>{formatServerMoney(order.total)}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-3'>
          <dt className='font-medium'>Checkout</dt>
          <dd>{order.checkout_type === 'guest' ? 'Guest' : 'Signed in'}</dd>
        </div>
      </dl>
      {order.checkout_type === 'guest' && (
        <p className='text-sm leading-6'>Keep your order reference and use this browser to access your guest order.</p>
      )}
    </>
  )
}
