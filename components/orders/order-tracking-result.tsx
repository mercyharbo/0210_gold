import Link from '@/components/storefront/navigation-link'
import { orderConfirmation } from '@/lib/commerce/order-confirmation'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { CheckoutOrder } from '@/types/commerce'
import { OrderTrackingProgress } from './order-tracking-progress'

export function OrderTrackingResult({ order }: { order: CheckoutOrder }) {
  const { title, message, canTrack } = orderConfirmation(order)

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div className='flex min-w-0 flex-col gap-3'>
        <h2 className='wrap-anywhere text-xl font-semibold'>Order {order.id}</h2>
        <p className='text-sm'>Placed on {formatOrderDate(order.created_at)}</p>
        <p className='wrap-anywhere text-sm font-semibold'>{formatServerMoney(order.total)}</p>
      </div>
      <div role='status' aria-atomic='true' className='flex flex-col gap-2'>
        <h3 className='text-base font-semibold'>{title}</h3>
        <p className='text-sm leading-6'>{message}</p>
      </div>
      {canTrack && <OrderTrackingProgress order={order} />}
      {order.items.length > 0 && (
        <section aria-label='Purchased pieces' className='flex flex-col gap-3'>
          <h3 className='text-sm font-semibold'>Items</h3>
          <ul className='flex flex-col gap-3'>
            {order.items.map((item, index) => (
              <li key={`${item.product_id}-${index}`} className='flex flex-col gap-1 text-sm wrap-anywhere'>
                <p className='font-medium'>{item.name}</p>
                <p>
                  {[
                    item.karat?.toUpperCase(),
                    item.weight_grams ? item.weight_grams + ' g' : null,
                    item.size,
                    item.color,
                    'Quantity ' + item.quantity,
                  ].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {order.status === 'paid' && (
        <Link
          href={ownedOrderHref('/order-success', order.id, order.checkout_type)}
          className='w-fit text-sm underline underline-offset-4 hover:text-primary'
        >
          View order receipt
        </Link>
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
