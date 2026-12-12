import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'

const general = {
  name: '0210 Gold',
  email: 'support@example.com',
  phone: '',
  address: '',
  hours: 'Monday to Friday, 9 am to 5 pm',
}

const delivery = { fee: '5000', threshold: '0' }
type Values = typeof general & typeof delivery

export function SettingsForm({ section }: { section: 'general' | 'delivery' }) {
  const isGeneral = section === 'general'
  const form = useForm<Values>({ defaultValues: isGeneral ? general : delivery })
  const { errors, isDirty } = form.formState

  function field(name: keyof Values, label: string, placeholder?: string) {
    const id = `setting-${name}`
    const money = name === 'fee' || name === 'threshold'
    const error = errors[name]

    return (
      <Field data-invalid={Boolean(error)} className='min-w-0 gap-2'>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          className='h-11 rounded-md'
          type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'}
          inputMode={money ? 'decimal' : undefined}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...form.register(name, {
            validate: (value) => {
              if (money && !/^\d+(\.\d{1,2})?$/.test(value)) {
                return 'Enter a non-negative amount with up to two decimal places.'
              }
              if (name === 'name' && !value.trim()) {
                return 'Enter the store name.'
              }
              if (name === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                return 'Enter a valid email address.'
              }
              return true
            },
          })}
        />
        <FieldError id={`${id}-error`}>{error?.message}</FieldError>
      </Field>
    )
  }

  return (
    <form
      noValidate
      autoComplete='off'
      onSubmit={form.handleSubmit((values) => form.reset(values))}
      className='flex flex-col divide-y divide-border border-t border-border'
    >
      {isGeneral ? (
        <>
          <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
            <h2 className='text-base font-semibold'>Store details</h2>
            <div className='flex min-w-0 flex-col gap-5 @2xl:col-span-2'>
              {field('name', 'Store name')}
              {field('address', 'Store address', 'Street, city and state')}
              {field('hours', 'Business hours')}
            </div>
          </section>
          <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
            <h2 className='text-base font-semibold'>Customer support</h2>
            <div className='grid min-w-0 gap-5 @2xl:col-span-2 @3xl:grid-cols-2'>
              {field('email', 'Support email')}
              {field('phone', 'Phone number', '+234')}
            </div>
          </section>
        </>
      ) : (
        <section className='grid gap-5 py-6 @2xl:grid-cols-3'>
          <h2 className='text-base font-semibold'>Delivery fees</h2>
          <div className='flex min-w-0 flex-col gap-5 @2xl:col-span-2'>
            {field('fee', 'Local delivery fee (₦)')}
            <div className='flex flex-col gap-2'>
              {field('threshold', 'Free delivery threshold (₦)')}
              <p className='text-xs text-foreground/75'>Set to 0 to disable free delivery.</p>
            </div>
          </div>
        </section>
      )}

      <div className='flex flex-wrap items-center justify-between gap-4 py-5'>
        <p className='text-sm text-foreground/75'>Preview only. Changes reset on reload.</p>
        <div className='flex flex-wrap gap-2'>
          <Button type='button' variant='outline' className='h-11 rounded-md' disabled={!isDirty} onClick={() => form.reset()}>
            Discard
          </Button>
          <Button type='submit' className='h-11 rounded-md' disabled={!isDirty}>Save changes</Button>
        </div>
      </div>
    </form>
  )
}
