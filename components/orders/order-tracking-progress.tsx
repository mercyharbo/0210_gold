import { ClipboardList, Package, Truck, MapPin } from 'lucide-react'

const deliverySteps = [
  {
    title: 'Order placed',
    description: 'Your order has been accepted and its details recorded.',
    Icon: ClipboardList,
  },
  {
    title: 'Preparing your order',
    description: 'Your pieces are being prepared for dispatch.',
    Icon: Package,
  },
  {
    title: 'Dispatched',
    description: 'Your order has been handed over for delivery.',
    Icon: Truck,
  },
  {
    title: 'Delivered',
    description: 'Delivery has been recorded for your order.',
    Icon: MapPin,
  },
]

export function OrderTrackingProgress() {
  return (
    <section aria-labelledby='delivery-progress-heading' className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <h2 id='delivery-progress-heading' className='text-xl font-medium'>From order to delivery</h2>
        <p className='text-sm leading-6 text-gray-600'>
          A guide to the stages you may see. No stage is active until your order is retrieved.
        </p>
      </div>

      <ol className='flex flex-col'>
        {deliverySteps.map(({ title, description, Icon }, index) => (
          <li key={title} className='relative flex gap-5 py-5 first:pt-0 last:pb-0'>
            {index < deliverySteps.length - 1 && (
              <span aria-hidden='true' className='absolute bottom-0 left-5 top-10 border-l border-gray-200' />
            )}
            <span className='relative flex size-10 shrink-0 items-center justify-center border border-gray-200 bg-background text-gray-500'>
              <Icon aria-hidden='true' className='size-5' strokeWidth={1.5} />
            </span>
            <div className='flex flex-col gap-2'>
              <h3 className='text-sm font-medium'>{title}</h3>
              <p className='text-sm leading-6 text-gray-600'>{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
