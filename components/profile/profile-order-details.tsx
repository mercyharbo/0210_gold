import Link from '@/components/storefront/navigation-link'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { AccountOrder } from '@/types/account'
import { ProfileOrderStatus } from './profile-order-status'
import { OrderTrackingProgress } from '@/components/orders/order-tracking-progress'

export function ProfileOrderDetails({ order }: { order: AccountOrder }) {
  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <p className='text-sm'>Placed on {formatOrderDate(order.created_at)}</p>
      <ProfileOrderStatus order={order} />
      <OrderTrackingProgress order={order} />
      <section aria-label='Order items' className='flex flex-col gap-3'>
        <h3 className='text-sm font-semibold'>Items</h3>
        <ul className='divide-y divide-gray-200 border border-gray-200'>
          {order.items.map((item, index) => (
            <li
              key={`${item.product_id}-${index}`}
              className='flex min-w-0 flex-col gap-3 p-3 text-sm sm:flex-row sm:justify-between'
            >
              <div className='flex min-w-0 flex-col gap-1 wrap-anywhere'>
                <p className='font-medium'>{item.name}</p>
                {item.weight_grams && <p className='text-xs'>Weight: {item.weight_grams} g</p>}
                <p className='text-xs'>{[item.size, item.color, item.karat].filter(Boolean).join(' · ')}</p>
                <p className='text-xs'>Quantity {item.quantity} · {formatServerMoney(item.unit_price)} each</p>
              </div>
              <p className='wrap-anywhere font-medium'>{formatServerMoney(item.line_total)}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label='Shipping details' className='flex flex-col gap-2'>
        <h3 className='text-sm font-semibold'>Shipping details</h3>
        <div className='flex flex-col gap-1 border border-gray-200 p-3 text-sm wrap-anywhere'>
          <p className='font-medium'>{order.shipping.name}</p>
          <p>{order.shipping.address}</p>
          {order.shipping.locality && <p>{order.shipping.locality}</p>}
          <p>{order.shipping.local_area}, {order.shipping.state}, {order.shipping.country}</p>
          <p>{order.shipping.phone}</p>
        </div>
      </section>
      <dl aria-label='Order totals' className='flex flex-col gap-3 border-t border-gray-200 pt-4 text-sm'>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt>Subtotal</dt>
          <dd className='wrap-anywhere'>{formatServerMoney(order.subtotal)}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt>Delivery</dt>
          <dd className='wrap-anywhere'>{formatServerMoney(order.delivery)}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-3 font-semibold'>
          <dt>Total</dt>
          <dd className='wrap-anywhere'>{formatServerMoney(order.total)}</dd>
        </div>
      </dl>
      <div className='flex flex-wrap gap-4 text-sm'>
        {order.status === 'paid' && (
          <Link
            href={ownedOrderHref('/track-order', order.id, 'signed_in')}
            className='underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            Track delivery
          </Link>
        )}
        {(order.status === 'awaiting_payment' || order.status === 'payment_review') && (
          <Link
            href={ownedOrderHref('/payment-status', order.id, 'signed_in')}
            className='underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            View payment status
          </Link>
        )}
        <Link
          href='/contact'
          className='underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          Contact support
        </Link>
      </div>
    </div>
  )
}
