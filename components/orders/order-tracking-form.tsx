'use client'

import { Search } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { orderTrackingSchema, type OrderTrackingValues } from '@/lib/commerce/order-tracking'

export function OrderTrackingForm({ defaults, busy, onTrack, onDraftChange }: {
  defaults: OrderTrackingValues
  busy: boolean
  onTrack: (values: OrderTrackingValues) => void
  onDraftChange: () => void
}) {
  const form = useForm<OrderTrackingValues>({
    resolver: zodResolver(orderTrackingSchema),
    defaultValues: defaults,
    shouldFocusError: true,
  })

  return (
    <form
      onSubmit={form.handleSubmit(onTrack)}
      onChange={onDraftChange}
      noValidate
      className='flex w-full min-w-0 flex-col gap-6'
    >
      <fieldset disabled={busy} className='flex min-w-0 flex-col gap-6'>
        <legend className='sr-only'>Find your order</legend>
        <FieldGroup>
          <fieldset className='flex flex-col gap-3'>
            <legend className='pb-3 text-sm font-medium'>How did you purchase?</legend>
            <label className='flex cursor-pointer items-center gap-3 text-sm'>
              <input
                type='radio'
                value='signed_in'
                className='size-4 accent-primary focus-visible:outline-2 focus-visible:outline-primary'
                {...form.register('checkout_type')}
              />
              Account purchase
            </label>
            <label className='flex cursor-pointer items-center gap-3 text-sm'>
              <input
                type='radio'
                value='guest'
                className='size-4 accent-primary focus-visible:outline-2 focus-visible:outline-primary'
                {...form.register('checkout_type')}
              />
              Guest purchase — original browser
            </label>
            <FieldError errors={[form.formState.errors.checkout_type]} />
          </fieldset>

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
        </FieldGroup>

        <Button
          type='submit'
          disabled={busy}
          aria-busy={busy}
          className='h-12 w-full rounded-none bg-secondary px-6 text-primary-foreground hover:bg-primary sm:w-fit'
        >
          <Search aria-hidden='true' className='size-4' />
          {busy ? 'Finding your order...' : 'Track order'}
        </Button>
      </fieldset>
    </form>
  )
}
