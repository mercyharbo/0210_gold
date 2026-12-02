import Link from '@/components/storefront/navigation-link'
import { ArrowRight, ShoppingBag } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { OrderReceipt } from './order-receipt'

export function OrderConfirmation() {
  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div className='flex max-w-2xl flex-col items-start gap-5'>
        <ShoppingBag aria-hidden='true' className='size-8 text-primary' strokeWidth={1.5} />
        <h1 className='text-[28px] font-semibold leading-snug md:text-[34px]'>
          Order confirmation
        </h1>
        <p className='text-base leading-7 text-gray-600'>
          A place for every detail of your purchase. Your order summary and
          delivery information will appear here once your order is confirmed.
        </p>
        <p role='status' className='text-sm leading-6 text-gray-600'>
          No confirmed order is available. Online ordering is not connected yet;
          this page does not confirm a purchase or payment.
        </p>
      </div>

      <dl className='grid gap-6 border-y border-gray-200 py-6 sm:grid-cols-3'>
        {['Order number', 'Order date', 'Payment status'].map((label) => (
          <div key={label} className='flex flex-col gap-2'>
            <dt className='text-sm text-gray-600'>{label}</dt>
            <dd className='text-sm font-medium'>Not available</dd>
          </div>
        ))}
      </dl>

      <OrderReceipt />

      <div className='flex flex-wrap gap-4'>
        <Button asChild className='h-12 rounded-none bg-secondary px-6 text-primary-foreground hover:bg-primary'>
          <Link href='/shop'>
            Continue shopping
            <ArrowRight data-icon='inline-end' />
          </Link>
        </Button>
        <Button asChild variant='outline' className='h-12 rounded-none px-6'>
          <Link href='/track-order'>Track an order</Link>
        </Button>
      </div>

      <p className='text-sm text-gray-600'>
        A question about your order?{' '}
        <Link href='/contact' className='text-foreground underline underline-offset-4 hover:text-primary'>
          Contact us
        </Link>
      </p>
    </section>
  )
}
