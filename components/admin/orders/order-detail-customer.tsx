import { AccountAvatar } from '@/components/auth/account-menu-identity'
import type { AdminOrder } from '@/types/admin-orders'

export function OrderDetailCustomer({ order }: { order: AdminOrder }) {
  return (
    <aside aria-label='Customer and delivery details' className='flex min-w-0 flex-col divide-y divide-border rounded-lg border border-border px-5 sm:px-6'>
      <section className='flex min-w-0 flex-col gap-5 py-6'>
        <h2 className='text-base font-semibold'>Customer</h2>
        <div className='flex min-w-0 items-center gap-3'>
          <AccountAvatar name={order.shipping.name} size='lg' />
          <div className='flex min-w-0 flex-col gap-1'>
            <p className='text-sm font-medium wrap-anywhere'>{order.shipping.name}</p>
            <p className='text-xs'>{order.checkout_type === 'guest' ? 'Guest checkout' : 'Account checkout'}</p>
          </div>
        </div>
      </section>
      <section className='flex min-w-0 flex-col gap-3 py-6'>
        <h2 className='text-base font-semibold'>Shipping address</h2>
        <address className='flex flex-col gap-2 text-sm not-italic wrap-anywhere'>
          <p className='font-medium'>{order.shipping.name}</p>
          <p className='whitespace-pre-line'>{order.shipping.address}</p>
          <p>{[order.shipping.locality, order.shipping.local_area, order.shipping.state].filter(Boolean).join(', ')}</p>
          <p>{order.shipping.country}</p>
        </address>
      </section>
      <section className='flex min-w-0 flex-col gap-3 py-6'>
        <h2 className='text-base font-semibold'>Contact information</h2>
        <dl className='flex flex-col gap-3 text-sm'>
          <div className='flex flex-col gap-1'><dt className='font-medium'>Email</dt><dd className='wrap-anywhere'>{order.customer_email}</dd></div>
          <div className='flex flex-col gap-1'><dt className='font-medium'>Phone</dt><dd className='wrap-anywhere'>{order.shipping.phone}</dd></div>
        </dl>
      </section>
    </aside>
  )
}
