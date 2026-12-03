import { Field, FieldLabel } from '@/components/ui/field'

export function CheckoutPaymentSelector() {
  return (
    <section
      aria-labelledby='checkout-payment-heading'
      className='flex flex-col gap-5 border-t border-gray-200 pt-8'
    >
      <h2 id='checkout-payment-heading' className='text-xl font-medium'>
        Payment
      </h2>

      <Field orientation='horizontal' className='gap-4 border border-gray-200 p-5'>
        <input
          id='checkout-bachs'
          name='payment-method'
          type='radio'
          checked
          readOnly
          className='size-4 shrink-0 accent-primary'
        />

        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <FieldLabel htmlFor='checkout-bachs'>Bachs checkout</FieldLabel>
          <p className='text-xs leading-5'>Payment options will be provided by Bachs.</p>
        </div>
      </Field>

      <p className='text-sm leading-6'>
        Sandbox testing only. Review your total before opening secure Bachs checkout.
      </p>
    </section>
  )
}
