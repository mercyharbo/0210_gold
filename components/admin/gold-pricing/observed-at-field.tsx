import { useController, type Control } from 'react-hook-form'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldLabel, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { RateValues } from '@/lib/validations/gold-rates'

export function ObservedAtField({ control, disabled }: { control: Control<RateValues>; disabled: boolean }) {
  const { field: { value, onChange, onBlur, ref }, fieldState } = useController({ name: 'observed_at', control })
  const [date, time = ''] = value.split('T')
  const errorId = fieldState.error ? 'observed_at-error' : undefined

  return (
    <fieldset className='grid min-w-0 gap-3'>
      <legend className='pb-2 text-sm font-medium'>Observed at (WAT)</legend>
      <Field>
        <FieldLabel htmlFor='observed_at'>Date</FieldLabel>
        <DatePicker
          id='observed_at'
          label='Date observed (WAT)'
          ref={ref}
          value={date}
          onChange={day => onChange(`${day}T${time}`)}
          onBlur={onBlur}
          disabled={disabled}
          invalid={!!fieldState.error}
          describedBy={errorId}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor='observed-time'>Time (WAT)</FieldLabel>
        <Input
          id='observed-time'
          type='time'
          className='h-10'
          value={time}
          onChange={event => onChange(`${date}T${event.target.value}`)}
          onBlur={onBlur}
          disabled={disabled}
          aria-invalid={!!fieldState.error}
          aria-describedby={errorId}
        />
      </Field>
      <FieldError id='observed_at-error'>{fieldState.error?.message}</FieldError>
    </fieldset>
  )
}
