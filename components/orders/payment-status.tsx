import Link from '@/components/storefront/navigation-link'
import { CreditCard, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'

export function PaymentStatus() {
  return (
    <section className='mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div className='flex flex-col gap-4'>
        <h1 className='text-[28px] font-semibold leading-snug md:text-[34px]'>Payment status</h1>
        <p className='max-w-xl text-base leading-7 text-gray-600'>
          Check where your payment stands before taking the next step.
        </p>
      </div>

      <div className='grid gap-10 md:grid-cols-3 md:gap-12'>
        <section aria-labelledby='payment-result-heading' className='flex flex-col items-start gap-6 border-y border-gray-200 py-8 md:col-span-2'>
          <CreditCard aria-hidden='true' className='size-8 text-primary' strokeWidth={1.5} />
          <div className='flex flex-col gap-3' role='status'>
            <h2 id='payment-result-heading' className='text-2xl font-medium'>Payment not verified</h2>
            <p className='text-sm leading-6 text-gray-600'>
              No verified payment is available on this page. Payment checks are
              not connected yet, so we cannot show a successful or failed transaction.
            </p>
          </div>
          <dl className='flex w-full flex-col gap-4 border-t border-gray-200 py-5 text-sm'>
            <div className='flex flex-wrap justify-between gap-2'>
              <dt className='text-gray-600'>Payment reference</dt>
              <dd>Not available</dd>
            </div>
            <div className='flex flex-wrap justify-between gap-2'>
              <dt className='text-gray-600'>Amount</dt>
              <dd aria-label='Not available'>—</dd>
            </div>
          </dl>
          <div className='flex flex-col gap-3'>
            <Button disabled aria-describedby='payment-check-unavailable' className='h-12 rounded-none bg-secondary px-6 text-primary-foreground'>
              Check payment status
            </Button>
            <p id='payment-check-unavailable' className='text-xs leading-5 text-gray-600'>
              Payment verification is currently unavailable.
            </p>
          </div>
        </section>

        <aside aria-labelledby='payment-help-heading' className='flex flex-col items-start gap-5 bg-gray-50 p-6'>
          <ShieldCheck aria-hidden='true' className='size-6' strokeWidth={1.5} />
          <h2 id='payment-help-heading' className='text-xl font-medium'>Before you try again</h2>
          <p className='text-sm leading-6 text-gray-600'>
            If money has left your account and the outcome is unclear, contact us
            with your payment reference before making another payment.
          </p>
          <p className='text-sm leading-6 text-gray-600'>
            Never share your card PIN, password or verification code.
          </p>
          <Link href='/contact' className='text-sm font-medium underline underline-offset-4 hover:text-primary'>
            Get payment support
          </Link>
        </aside>
      </div>

      <div className='flex flex-wrap gap-4'>
        <Button asChild variant='outline' className='h-12 rounded-none px-6'>
          <Link href='/order-success'>Order confirmation</Link>
        </Button>
        <Button asChild variant='outline' className='h-12 rounded-none px-6'>
          <Link href='/shop'>Continue shopping</Link>
        </Button>
      </div>
    </section>
  )
}
