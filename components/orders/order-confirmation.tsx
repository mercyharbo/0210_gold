'use client'

import Link from '@/components/storefront/navigation-link'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { accountOrderStatus, formatOrderDate } from '@/lib/commerce/account-orders'
import { orderConfirmation } from '@/lib/commerce/order-confirmation'
import { matchesPayment } from '@/lib/commerce/payment-status'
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

  const order = orderId && !error && matchesPayment(data?.data, orderId, checkoutType) ? data?.data : undefined
  const confirmation = order && orderConfirmation(order)

  function refreshOrder() {
    void mutate().catch(() => {
      // SWR exposes the refresh error through ApiFeedback.
    })
  }


  if (orderId && isLoading && !error && !order) {
    return <OrderConfirmationLoading />
  }

  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div role='status' aria-atomic='true' className='flex max-w-2xl flex-col gap-4'>
        <h1 className='text-3xl font-semibold'>{confirmation?.title ?? 'Order confirmation'}</h1>
        {confirmation && <p className='text-base leading-7'>{confirmation.message}</p>}
      </div>
      {!orderId && <p>Open the original link from checkout to view your order.</p>}
      {orderId && !order && (
        <ApiFeedback
          error
          message={error?.message || 'We couldn’t verify this order. Check your checkout link or contact support.'}
          onRetry={refreshOrder}
          isRetrying={isValidating}
        />
      )}
      {checkoutType === 'signed_in' && error?.status === 401 && (
        <Link href='/login' className='w-fit underline underline-offset-4'>Sign in</Link>
      )}
      {order && confirmation && (
        <>
          <VerifiedOrderEffects order={order} />
          <dl className='grid gap-6 border-y border-gray-200 py-6 text-sm sm:grid-cols-3'>
            <div className='flex min-w-0 flex-col gap-2'>
              <dt>Order number</dt>
              <dd className='wrap-anywhere'>{order.id}</dd>
            </div>
            <div className='flex flex-col gap-2'>
              <dt>Order date</dt>
              <dd>{formatOrderDate(order.created_at)}</dd>
            </div>
            <div className='flex flex-col gap-2'>
              <dt>Payment status</dt>
              <dd>{accountOrderStatus(order).label}</dd>
            </div>
          </dl>
          <OrderReceipt order={order} showFulfilment={confirmation.canTrack} />
          <div className='flex flex-wrap items-center gap-5 text-sm'>
            {confirmation.canTrack ? (
              <Link
                href={ownedOrderHref('/track-order', order.id, order.checkout_type)}
                className='underline underline-offset-4 hover:text-primary'
              >
                Track delivery
              </Link>
            ) : (
              <Button type='button' variant='outline' disabled={isValidating} onClick={refreshOrder}>
                {isValidating ? 'Refreshing…' : 'Refresh order'}
              </Button>
            )}
            <Link
              href={ownedOrderHref('/payment-status', order.id, order.checkout_type)}
              className='underline underline-offset-4 hover:text-primary'
            >
              View payment status
            </Link>
          </div>
        </>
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
