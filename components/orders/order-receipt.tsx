import { MapPin } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { formatServerMoney } from '@/lib/commerce/money'
import type { CheckoutOrder } from '@/types/commerce'

export function OrderReceipt({ order }: { order: CheckoutOrder }) {
  return (
    <div className='grid gap-10 lg:grid-cols-3 lg:gap-12'>
      <section aria-labelledby='order-items-heading' className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
        <h2 id='order-items-heading' className='text-xl font-medium'>
          Your pieces
        </h2>
        <ul className='flex flex-col divide-y divide-gray-200'>
          {order.items.map((line, index) => (
            <li key={index} className='flex min-w-0 flex-col gap-2 py-4 text-sm'>
              <Link href={'/products/' + line.slug} className='wrap-anywhere font-medium hover:text-primary'>
                {line.name}
              </Link>
              <p className='wrap-anywhere'>
                {[line.karat, line.weight_grams ? `${line.weight_grams} g` : null, line.color, line.size].filter(Boolean).join(' / ')}
              </p>
              <p>Quantity: {line.quantity}</p>
              <p className='wrap-anywhere'>{formatServerMoney(line.unit_price)} each</p>
              <p className='wrap-anywhere font-medium'>{formatServerMoney(line.line_total)}</p>
            </li>
          ))}
        </ul>
        <dl className='flex flex-col gap-4 text-sm'>
          {(
            [
              ['Subtotal', order.subtotal],
              ['Delivery', order.delivery],
              ['Total', order.total],
            ] as const
          ).map(([label, amount]) => (
            <div key={label} className='flex flex-wrap justify-between gap-3'>
              <dt>{label}</dt>
              <dd className='wrap-anywhere'>{formatServerMoney(amount)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section
        aria-labelledby='order-delivery-heading'
        className='flex min-w-0 flex-col items-start gap-5 bg-gray-50 p-6'
      >
        <MapPin aria-hidden='true' className='size-5' />
        <h2 id='order-delivery-heading' className='text-xl font-medium'>
          Delivery details
        </h2>
        <address className='flex flex-col gap-2 wrap-anywhere text-sm not-italic'>
          <p>{order.shipping.name}</p>
          <p>{order.shipping.address}</p>
          {order.shipping.locality && <p>{order.shipping.locality}</p>}
          <p>
            {order.shipping.local_area}, {order.shipping.state}, {order.shipping.country}
          </p>
          <p>{order.shipping.phone}</p>
        </address>
        <p className='text-sm'>Fulfilment: {order.fulfilment_status.replaceAll('_', ' ')}</p>
        {order.carrier && <p className='wrap-anywhere text-sm'>Carrier: {order.carrier}</p>}
        {order.tracking_reference && (
          <p className='wrap-anywhere text-sm'>Tracking reference: {order.tracking_reference}</p>
        )}
      </section>
    </div>
  )
}
