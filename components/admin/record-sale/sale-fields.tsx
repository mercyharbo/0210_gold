import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { amounts } from '@/lib/admin/sale-draft'
import type { SaleForm } from '@/types/admin-sales'

export const channels = { offline: 'Offline', instagram: 'Instagram', whatsapp: 'WhatsApp' }
const payments = { full: 'Full payment', deposit: 'Deposit' }

function Choice({ name, label }: { name: 'channel' | 'payment'; label: string }) {
  const { control } = useFormContext<SaleForm>()
  const choices = name === 'channel' ? channels : payments

  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger size='md' id={name} className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(choices).map(([key, title]) => (
                <SelectItem key={key} value={key}>{title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </Field>
  )
}

export function SaleFields() {
  const { register, control, formState: { errors } } = useFormContext<SaleForm>()
  const payment = useWatch({ control, name: 'payment' })

  return (
    <>
      <section className='grid gap-4 rounded-xl border p-4 sm:grid-cols-2 sm:p-5'>
        <h2 className='font-medium sm:col-span-2'>Payment received</h2>
        <Choice label='Sales channel' name='channel' />
        <Choice label='Payment type' name='payment' />
        <Field>
          <FieldLabel htmlFor='receipt'>Receipt reference</FieldLabel>
          <Input
            id='receipt'
            className='h-10'
            aria-invalid={!!errors.receipt}
            {...register('receipt', {
              validate: value => /^[A-Za-z0-9_.:-]{1,100}$/.test(value.trim()) ||
                'Use 1–100 letters, digits, dots, underscores, colons or hyphens.',
            })}
          />
          <FieldError errors={[errors.receipt]} />
          <p className='text-xs text-muted-foreground'>Use a unique payment reference. Leave out bank and customer details.</p>
        </Field>
        {payment === 'deposit' && (
          <Field>
            <FieldLabel htmlFor='amount'>Deposit received (₦)</FieldLabel>
            <Input
              className='h-10'
              id='amount'
              inputMode='decimal'
              aria-invalid={!!errors.amount}
              {...register('amount', {
                validate: (_, form) => form.payment === 'full' || amounts(form).depositValid ||
                  'Enter a positive deposit below the sale total, with up to two decimal places.',
              })}
            />
            <FieldError errors={[errors.amount]} />
          </Field>
        )}
      </section>
      <section className='grid gap-4 rounded-xl border p-4 sm:grid-cols-2 sm:p-5'>
        <h2 className='font-medium sm:col-span-2'>Customer details (optional)</h2>
        <Field className='sm:col-span-2'>
          <FieldLabel htmlFor='name'>Name</FieldLabel>
          <Input
            className='h-10'
            id='name'
            maxLength={200}
            aria-invalid={!!errors.name}
            {...register('name')}
          />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field>
          <FieldLabel htmlFor='phone'>Phone</FieldLabel>
          <Input
            className='h-10'
            id='phone'
            type='tel'
            maxLength={30}
            aria-invalid={!!errors.phone}
            {...register('phone', {
              validate: value => !value.trim() || (/^\+?[0-9 ()-]+$/.test(value.trim()) &&
                /^\d{7,15}$/.test(value.replace(/\D/g, ''))) || 'Enter a phone number with 7–15 digits.',
            })}
          />
          <FieldError errors={[errors.phone]} />
        </Field>
        <Field>
          <FieldLabel htmlFor='email'>Email</FieldLabel>
          <Input
            className='h-10'
            id='email'
            type='email'
            maxLength={320}
            aria-invalid={!!errors.email}
            {...register('email', {
              validate: value => !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ||
                'Enter a valid email address.',
            })}
          />
          <FieldError errors={[errors.email]} />
        </Field>
      </section>
    </>
  )
}
