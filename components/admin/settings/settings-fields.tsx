import { useFormContext, useWatch, type FieldPath } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { SettingsSection, SettingsValues } from '@/lib/validations/admin-settings'

type Props = {
  name: FieldPath<SettingsValues>
  label: string
  type?: 'tel' | 'email' | 'text'
  inputMode?: 'numeric' | 'decimal'
  options?: [string, string][]
}

function Setting({ name, label, type = 'text', inputMode, options }: Props) {
  const form = useFormContext<SettingsValues>()
  const { error } = form.getFieldState(name, form.formState)
  const id = 'setting-' + name
  const props = {
    id,
    'aria-invalid': !!error,
    'aria-describedby': error ? id + '-error' : undefined,
    ...form.register(name),
  }

  return (
    <Field data-invalid={!!error} className='min-w-0 gap-2'>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {options ? (
        <select
          {...props}
          className='h-11 w-full rounded-md border bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary'
        >
          {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
        </select>
      ) : (
        <Input {...props} className='h-11' type={type} inputMode={inputMode} />
      )}
      <FieldError id={id + '-error'}>{error?.message}</FieldError>
    </Field>
  )
}

function DeliveryFields() {
  const { control } = useFormContext<SettingsValues>()
  const mode = useWatch({ control, name: 'delivery_mode' })

  return (
    <>
      <section className='grid gap-4 py-5'>
        <h2 className='font-semibold'>Delivery charges</h2>
        <p className='text-sm text-gray-600'>
          Choose delivery included if the selling price already covers delivery. Checkout will add no extra fee.
        </p>
        <Setting
          name='delivery_mode'
          label='Pricing method'
          options={[
            ['included', 'Delivery included'],
            ['flat', 'Flat delivery fee'],
            ['threshold', 'Flat fee with free delivery threshold'],
          ]}
        />
        <div className='grid items-start gap-4 @xl:grid-cols-2'>
          {mode !== 'included' && <Setting name='local_shipping_fee' label='Flat fee (₦)' inputMode='decimal' />}
          {mode === 'threshold' && <Setting name='free_shipping_threshold' label='Free delivery from (₦)' inputMode='decimal' />}
        </div>
        {mode === 'threshold' && <p className='text-sm text-gray-600'>Orders at or above this subtotal qualify for free delivery.</p>}
      </section>
      <section className='grid gap-4 py-5'>
        <h2 className='font-semibold'>Delivery information</h2>
        <p className='text-sm text-gray-600'>
          These details are public. Coverage describes service areas and does not block orders.
          Leave unconfirmed details blank. Enter both delivery times and the day type together.
        </p>
        <Setting name='delivery_coverage' label='Delivery coverage (optional)' />
        <div className='grid items-start gap-4 @2xl:grid-cols-3'>
          <Setting name='delivery_min_days' label='Minimum days' inputMode='numeric' />
          <Setting name='delivery_max_days' label='Maximum days' inputMode='numeric' />
          <Setting
            name='delivery_day_type'
            label='Day type'
            options={[['', 'Unspecified'], ['business', 'Business days'], ['calendar', 'Calendar days']]}
          />
        </div>
      </section>
    </>
  )
}

export function SettingsFields({ section }: { section: SettingsSection }) {
  if (section === 'delivery') return <DeliveryFields />

  return (
    <>
      <section className='grid gap-4 py-5'>
        <h2 className='font-semibold'>Business details</h2>
        <p className='text-sm text-gray-600'>
          All details here are public. Leave the address blank if you have no public shop.
        </p>
        <div className='grid items-start gap-4 @xl:grid-cols-2'>
          <Setting name='store_name' label='Business name' />
          <Field className='gap-2'>
            <FieldLabel htmlFor='store-currency'>Primary currency</FieldLabel>
            <Input id='store-currency' className='h-11' value='NGN' readOnly />
          </Field>
        </div>
        <Setting name='store_address' label='Business address (optional)' />
        <Setting name='business_hours' label='Business hours (optional)' />
      </section>
      <section className='grid gap-4 py-5'>
        <h2 className='font-semibold'>Customer support</h2>
        <Setting name='support_email' label='Support email (optional)' type='email' />
        <div className='grid items-start gap-4 @xl:grid-cols-2'>
          <Setting name='support_phone' label='Phone number (optional)' type='tel' />
          <Setting name='whatsapp_number' label='WhatsApp number (optional)' type='tel' />
        </div>
      </section>
    </>
  )
}
