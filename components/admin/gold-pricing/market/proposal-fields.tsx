import { useWatch, type UseFormReturn } from 'react-hook-form'
import { Field, FieldLabel, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { ProposalValues } from '@/lib/validations/gold-market'

type Props = {
  form: UseFormReturn<ProposalValues>
  supplierAvailable: boolean
  disabled: boolean
}

export function ProposalFields({ form, supplierAvailable, disabled }: Props) {
  const basis = useWatch({ control: form.control, name: 'basis' })
  const custom = basis === 'custom'
  const name = custom ? 'custom_rate' : 'markup_percent'
  const errors = form.formState.errors

  return (
    <fieldset disabled={disabled} className='grid min-w-0 gap-4'>
      <Field>
        <FieldLabel htmlFor='market-method'>Pricing method</FieldLabel>
        <select
          id='market-method'
          className='h-11 w-full min-w-0 rounded-md border bg-background px-3 text-sm focus-visible:outline-primary'
          aria-invalid={!!errors.basis}
          aria-describedby='method-error'
          {...form.register('basis')}
        >
          <option value=''>Choose a method</option>
          <option value='supplier' disabled={!supplierAvailable}>Markup on supplier cost</option>
          <option value='market'>Markup on market rate</option>
          <option value='custom'>Custom selling rate</option>
        </select>
        <FieldError id='method-error'>{errors.basis?.message}</FieldError>
      </Field>
      {basis && (
        <Field key={name}>
          <FieldLabel htmlFor={name}>{custom ? 'Final selling rate (NGN)' : 'Markup (%)'}</FieldLabel>
          <Input
            id={name}
            inputMode='decimal'
            aria-invalid={!!errors[name]}
            aria-describedby='amount-help amount-error'
            {...form.register(name)}
          />
          <p id='amount-help' className='text-xs leading-5 text-gray-600'>
            {custom ? 'No markup will be added to this amount.' : 'Markup is added to the selected cost. It differs from net profit margin.'}
          </p>
          <FieldError id='amount-error'>{errors[name]?.message}</FieldError>
        </Field>
      )}
    </fieldset>
  )
}
