'use client'

import Link from '@/components/storefront/navigation-link'
import { Search } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useToast } from '@/stores/hooks/use-toast'
import { OrderTrackingProgress } from './order-tracking-progress'

const trackingFormSchema = z.object({
  order_reference: z.string().trim().min(1, 'Enter your order reference.').max(100, 'Use no more than 100 characters.'),
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
})

type TrackingFormValues = z.infer<typeof trackingFormSchema>

export function OrderTracking() {
  const { toast } = useToast()
  const form = useForm<TrackingFormValues>({
    resolver: zodResolver(trackingFormSchema),
    defaultValues: { order_reference: '', email: '' },
    shouldFocusError: true,
  })

  function handleTrackOrder() {
    // UI only: retain the form values without calling the retired order action.
    toast('Order tracking is not connected yet. Contact us for help with an existing order.', 'info')
  }

  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div className='flex max-w-2xl flex-col gap-4'>
        <h1 className='text-[28px] font-semibold leading-snug md:text-[34px]'>Track your order</h1>
        <p className='text-base leading-7 text-gray-600'>
          Keep the details of your purchase close. Use your order reference and
          the email address entered at checkout to look up your order.
        </p>
      </div>

      <div className='grid gap-10 lg:grid-cols-2 lg:gap-16'>
        <div className='flex flex-col items-start gap-6'>
          <form onSubmit={form.handleSubmit(handleTrackOrder)} noValidate className='flex w-full flex-col gap-6'>
            <FieldGroup>
              <Field data-invalid={Boolean(form.formState.errors.order_reference)}>
                <FieldLabel htmlFor='tracking-order-reference'>Order reference</FieldLabel>
                <Input
                  id='tracking-order-reference'
                  placeholder='Enter your order reference'
                  autoComplete='off'
                  maxLength={100}
                  aria-invalid={Boolean(form.formState.errors.order_reference)}
                  aria-describedby={form.formState.errors.order_reference ? 'tracking-reference-error' : undefined}
                  className='h-12 rounded-none border-gray-200 bg-gray-50'
                  {...form.register('order_reference')}
                />
                <FieldError id='tracking-reference-error' errors={[form.formState.errors.order_reference]} />
              </Field>

              <Field data-invalid={Boolean(form.formState.errors.email)}>
                <FieldLabel htmlFor='tracking-email'>Email address</FieldLabel>
                <Input
                  id='tracking-email'
                  type='email'
                  autoComplete='email'
                  placeholder='Email used at checkout'
                  aria-invalid={Boolean(form.formState.errors.email)}
                  aria-describedby={form.formState.errors.email ? 'tracking-email-error' : undefined}
                  className='h-12 rounded-none border-gray-200 bg-gray-50'
                  {...form.register('email')}
                />
                <FieldError id='tracking-email-error' errors={[form.formState.errors.email]} />
              </Field>
            </FieldGroup>

            <Button type='submit' aria-describedby='tracking-availability' className='h-12 w-full rounded-none bg-secondary px-6 text-primary-foreground hover:bg-primary sm:w-fit'>
              <Search data-icon='inline-start' />
              Track order
            </Button>
            <p id='tracking-availability' className='text-sm leading-6 text-gray-600'>
              Online tracking is not connected yet. This form will not send your
              details or retrieve an order.
            </p>
          </form>

          <div className='flex w-full flex-col gap-3 border-t border-gray-200 py-6'>
            <h2 className='text-base font-medium'>Need a hand?</h2>
            <p className='text-sm leading-6 text-gray-600'>
              If you cannot find your reference or need help with a delivery, contact us.
            </p>
            <Link href='/contact' className='w-fit text-sm font-medium underline underline-offset-4 hover:text-primary'>
              Contact order support
            </Link>
          </div>
        </div>

        <div className='bg-gray-50 p-6 md:p-8'>
          <OrderTrackingProgress />
        </div>
      </div>
    </section>
  )
}
