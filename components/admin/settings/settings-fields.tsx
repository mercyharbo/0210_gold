import type { UseFormReturn } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { SettingsSection } from '@/lib/validations/admin-settings'
import type { SettingsFormValues } from './settings-form'

type Props = {
  section: SettingsSection
  form: UseFormReturn<SettingsFormValues>
}

export function SettingsFields({ section, form }: Props) {
  const { errors } = form.formState

  function field(name: keyof SettingsFormValues, label: string, placeholder?: string) {
    const id = `setting-${name}`
    const money = name === 'local_shipping_fee' || name === 'free_shipping_threshold'
    const error = errors[name]

    return (
      <Field data-invalid={Boolean(error)} className='min-w-0 gap-2'>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          className='h-11 rounded-md'
          type={name === 'support_email' ? 'email' : name === 'support_phone' ? 'tel' : 'text'}
          inputMode={money ? 'decimal' : undefined}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...form.register(name)}
        />
        <FieldError id={`${id}-error`}>{error?.message}</FieldError>
      </Field>
    )
  }

  if (section === 'delivery') {
    return (
      <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
        <h2 className='text-base font-semibold'>Delivery fees</h2>
        <div className='flex min-w-0 flex-col gap-5 @2xl:col-span-2'>
          {field('local_shipping_fee', 'Local delivery fee (₦)')}
          <div className='flex flex-col gap-2'>
            {field('free_shipping_threshold', 'Free delivery threshold (₦)')}
            <p className='text-xs text-foreground/75'>Set to 0 to disable free delivery.</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <>
      <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
        <h2 className='text-base font-semibold'>Store details</h2>
        <div className='flex min-w-0 flex-col gap-5 @2xl:col-span-2'>
          {field('store_name', 'Store name')}
          {field('store_address', 'Store address', 'Street, city and state')}
          {field('business_hours', 'Business hours')}
        </div>
      </section>
      <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
        <h2 className='text-base font-semibold'>Customer support</h2>
        <div className='grid min-w-0 gap-5 @2xl:col-span-2 @3xl:grid-cols-2'>
          {field('support_email', 'Support email')}
          {field('support_phone', 'Phone number', '+234')}
        </div>
      </section>
    </>
  )
}
