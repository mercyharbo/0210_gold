import { MapPin, Package } from 'lucide-react'

export function OrderReceipt() {
  return (
    <div className='grid gap-10 lg:grid-cols-3 lg:gap-12'>
      <section aria-labelledby='order-items-heading' className='flex flex-col gap-6 lg:col-span-2'>
        <h2 id='order-items-heading' className='text-xl font-medium'>Your pieces</h2>
        <div className='flex flex-col items-start gap-4 border-y border-gray-200 py-8'>
          <Package aria-hidden='true' className='size-6 text-gray-500' strokeWidth={1.5} />
          <p className='text-sm leading-6 text-gray-600'>
            Items from your confirmed order will appear here. Your shopping bag
            is not an order receipt.
          </p>
        </div>
        <dl className='flex flex-col gap-4 text-sm'>
          {['Subtotal', 'Delivery', 'Total'].map((label) => (
            <div key={label} className='flex items-center justify-between gap-4'>
              <dt className={label === 'Total' ? 'font-medium' : 'text-gray-600'}>{label}</dt>
              <dd aria-label='Not available'>—</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby='order-delivery-heading' className='flex flex-col items-start gap-5 bg-gray-50 p-6'>
        <MapPin aria-hidden='true' className='size-5' strokeWidth={1.5} />
        <h2 id='order-delivery-heading' className='text-xl font-medium'>Delivery details</h2>
        <p className='text-sm leading-6 text-gray-600'>
          Your recipient and delivery address will appear with your confirmed order.
        </p>
        <p className='text-sm leading-6 text-gray-600'>
          Delivery updates will be shown when they are available. No delivery date
          has been confirmed.
        </p>
      </section>
    </div>
  )
}
