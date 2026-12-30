import Link from '@/components/storefront/navigation-link'
import { formatOrderTimestamp } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { orderConfirmation } from '@/lib/commerce/order-confirmation'
import { ProfileOrderLink } from './profile-order-link'
import type { AccountOrder } from '@/types/account'
import { ProfileOrderStatus } from './profile-order-status'
import { OrderTrackingProgress } from '@/components/orders/order-tracking-progress'

export function ProfileOrderDetails({ order }: { order: AccountOrder }) {
  const { canTrack, message } = orderConfirmation(order)
  const declined = order.status === 'paid' && order.acceptance_status === 'declined'

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-col gap-3 text-sm'>
        <p>Placed on <time dateTime={order.created_at}>{formatOrderTimestamp(order.created_at)}</time></p>
        <div role='status' aria-atomic='true' className='flex flex-col gap-2'>
          <ProfileOrderStatus order={order} />
          {!canTrack && <p className='leading-6'>{message}</p>}
        </div>
      </div>
      {canTrack && <OrderTrackingProgress order={order} />}
      <section aria-label='Order items' className='flex flex-col gap-3'>
        <h3 className='text-sm font-semibold'>Items and prices at checkout</h3>
        <ul className='divide-y divide-gray-200 border border-gray-200'>
          {order.items.map((item, index) => {
            const breakdown = item.price_breakdown
            const karat = item.karat ?? breakdown?.karat
            const grams = item.weight_grams ?? breakdown?.weight_grams

            return (
              <li key={index} className='flex min-w-0 flex-col gap-3 p-4 text-sm wrap-anywhere'>
                <div className='flex flex-col gap-1'>
                  <p className='font-medium'>{item.name}</p>
                  {item.sku && <p className='text-xs'>Product SKU: {item.sku}</p>}
                  {item.variant_sku && <p className='text-xs'>Variant SKU: {item.variant_sku}</p>}
                </div>
                {(karat || grams || item.size || item.color) && (
                  <ul className='flex flex-wrap gap-x-4 gap-y-1 text-xs' aria-label='Selected options'>
                    {karat && <li>Purity: {karat.toUpperCase()}</li>}
                    {grams && <li>Weight per piece: {grams} g</li>}
                    {item.size && <li>Size: {item.size}</li>}
                    {item.color && <li>Colour: {item.color}</li>}
                  </ul>
                )}
                {breakdown && (
                  <p className='text-xs'>
                    Gold rate at checkout: {formatServerMoney(breakdown.selling_rate_per_gram)} per gram
                  </p>
                )}
                <div className='flex flex-wrap items-baseline justify-between gap-2'>
                  <p>Quantity {item.quantity} · {formatServerMoney(item.unit_price)} each</p>
                  <p className='font-semibold'>
                    <span className='sr-only'>Line total </span>
                    {formatServerMoney(item.line_total)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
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
          <dt>{declined ? 'Original order total' : 'Total'}</dt>
          <dd className='wrap-anywhere'>{formatServerMoney(order.total)}</dd>
        </div>
      </dl>
      <section aria-label='Shipping details' className='flex flex-col gap-2'>
        <h3 className='text-sm font-semibold'>Delivery address at checkout</h3>
        <address className='flex flex-col gap-1 border border-gray-200 p-4 text-sm wrap-anywhere not-italic'>
          <p className='font-medium'>{order.shipping.name}</p>
          <p>{order.shipping.address}</p>
          {order.shipping.locality && <p>{order.shipping.locality}</p>}
          <p>{order.shipping.local_area}, {order.shipping.state}, {order.shipping.country}</p>
          <p>{order.shipping.phone}</p>
        </address>
      </section>
      <div className='flex flex-wrap gap-4 text-sm'>
        <ProfileOrderLink order={order} />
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
