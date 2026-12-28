import { useFormContext } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { references, validDecimal, type Draft } from '@/lib/admin/procurement'
import type { Action } from '@/lib/validations/procurement'

export function MilestoneFields({ action }: { action: Exclude<Action, 'inspect'> }) {
  const { register, formState: { errors } } = useFormContext<Draft>()
  const [, label] = references[action]

  return (
    <>
      {action === 'supplier_paid' && (
        <>
          <p className='text-sm'>Record a payment already made to the supplier. Saving this entry will not transfer money.</p>
          <div className='grid gap-4 sm:grid-cols-2'>
            <Field>
              <FieldLabel htmlFor='amount'>Amount paid</FieldLabel>
              <Input
                id='amount'
                className='h-10'
                inputMode='decimal'
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount && 'amount-error'}
                {...register('amount', {
                  validate: value => validDecimal(value.trim(), 16, 2) || 'Enter a positive amount with up to two decimal places.',
                })}
              />
              {errors.amount && <FieldError id='amount-error'>{errors.amount.message}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor='currency'>Currency code</FieldLabel>
              <Input
                id='currency'
                className='h-10'
                placeholder='AED'
                maxLength={3}
                aria-invalid={Boolean(errors.currency)}
                aria-describedby={errors.currency && 'currency-error'}
                {...register('currency', { pattern: /^[a-zA-Z]{3}$/, required: true })}
              />
              {errors.currency && <FieldError id='currency-error'>{errors.currency.message || 'Enter a three-letter currency code.'}</FieldError>}
            </Field>
          </div>
        </>
      )}
      {action === 'packaged' && <p className='text-sm'>Confirm every inspected piece is packaged. This can notify the customer and unlock dispatch.</p>}
      <Field>
        <FieldLabel htmlFor='reference'>{label}</FieldLabel>
        <Input
          id='reference'
          className='h-10'
          maxLength={160}
          aria-invalid={Boolean(errors.reference)}
          aria-describedby={errors.reference && 'reference-error'}
          {...register('reference', { validate: value => Boolean(value.trim()) || 'Enter the reference.' })}
        />
        {errors.reference && <FieldError id='reference-error'>{errors.reference.message}</FieldError>}
      </Field>
    </>
  )
}
