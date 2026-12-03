import Link from '@/components/storefront/navigation-link'
import { ProfileOrderStatus } from '@/components/profile/profile-order-status'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { CheckoutOrder } from '@/types/commerce'
import { OrderTrackingProgress } from './order-tracking-progress'

export function OrderTrackingResult({ order }: { order: CheckoutOrder }) {
  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div className='flex min-w-0 flex-col gap-3'>
        <h2 className='wrap-anywhere text-xl font-semibold'>Order {order.id}</h2>
        <p className='text-sm'>Placed on {formatOrderDate(order.created_at)}</p>
        <p className='wrap-anywhere text-sm font-semibold'>{formatServerMoney(order.total)}</p>
        <ProfileOrderStatus order={order} />
      </div>
      <OrderTrackingProgress order={order} />
      {order.status !== 'paid' && (
        <p role='status' className='text-sm leading-6'>
          {order.status === 'awaiting_payment'
            ? 'Payment has not been confirmed. If you have tried to pay, please don’t pay again.'
            : order.status === 'payment_review'
              ? 'Your payment needs a closer look. Please contact us with your order reference. Please don’t pay again.'
              : 'This order is cancelled or its payment window has closed. If you were debited, please contact support before paying again.'}
        </p>
      )}
      {(order.status === 'awaiting_payment' || order.status === 'payment_review') && (
        <Link
          href={ownedOrderHref('/payment-status', order.id, order.checkout_type)}
          className='w-fit text-sm underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          View payment status
        </Link>
      )}
    </div>
  )
}
