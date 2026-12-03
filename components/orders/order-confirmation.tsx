'use client'

import Link from '@/components/storefront/navigation-link'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { CheckoutType } from '@/types/commerce'
import { OrderReceipt } from './order-receipt'
import { OrderConfirmationLoading } from './order-confirmation-loading'
import { VerifiedOrderEffects } from './verified-order-effects'

export function OrderConfirmation({
  orderId,
  checkoutType,
}: {
  orderId: string | null
  checkoutType: CheckoutType
}) {
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, checkoutType)
  const order = data?.data

  if (isLoading && !order) return <OrderConfirmationLoading />

  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div className='flex max-w-2xl flex-col gap-5'>
        <h1 className='text-3xl font-semibold'>
          {order?.status === 'paid' ? 'Payment confirmed' : 'Order confirmation'}
        </h1>
        <p className='text-base leading-7'>
          {order?.status === 'paid'
            ? 'Thank you—your payment was successful.'
            : 'Your payment is not confirmed yet. View payment status for updates. Please don’t pay again if you have already tried.'}
        </p>
      </div>
      <ApiFeedback
        error
        message={error?.message}
        onRetry={() => {
          void mutate()
        }}
        isRetrying={isValidating}
      />
      {order ? (
        <>
          <VerifiedOrderEffects order={order} />
          <dl className='grid gap-6 border-y border-gray-200 py-6 text-sm sm:grid-cols-3'>
            <div className='flex min-w-0 flex-col gap-2'>
              <dt>Order number</dt>
              <dd className='wrap-anywhere'>{order.id}</dd>
            </div>
            <div className='flex flex-col gap-2'>
              <dt>Order date</dt>
              <dd>{new Date(order.created_at).toLocaleDateString('en-NG')}</dd>
            </div>
            <div className='flex flex-col gap-2'>
              <dt>Payment status</dt>
              <dd>{order.status.replaceAll('_', ' ')}</dd>
            </div>
          </dl>
          <OrderReceipt order={order} />
          {order.status === 'paid' && (
            <Link href={ownedOrderHref('/track-order', order.id, order.checkout_type)} className='w-fit text-sm underline'>
              Track delivery
            </Link>
          )}
          <Link
            href={ownedOrderHref('/payment-status', order.id, order.checkout_type)}
            className='w-fit text-sm underline'
          >
            View payment status
          </Link>
        </>
      ) : (
        !error && <p>No order reference was provided. Open the return link from your checkout.</p>
      )}
      {checkoutType === 'guest' && (
        <p className='text-sm'>
          Guest access works in the original browser while its checkout cookie remains available. Contact
          support if access is lost.
        </p>
      )}
      <div className='flex flex-wrap gap-5 text-sm underline'>
        <Link href='/shop'>Continue shopping</Link>
        <Link href='/contact'>Contact support</Link>
      </div>
    </section>
  )
}
