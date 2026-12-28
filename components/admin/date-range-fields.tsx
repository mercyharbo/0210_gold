import { useId } from 'react'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldLabel } from '@/components/ui/field'

type Dates = { date_from: string; date_to: string }

type Props = {
  legend: string
  dates: Dates
  error?: string
  onChange: (dates: Dates) => void
}

export function DateRangeFields({ legend, dates, error, onChange }: Props) {
  const id = useId()

  return (
    <fieldset className='grid min-w-0 gap-4'>
      <legend className='pb-2 text-sm font-medium'>{legend}</legend>
      {(['date_from', 'date_to'] as const).map(name => {
        const label = name === 'date_from' ? 'From' : 'To'
        const fieldId = `${id}-${name}`

        return (
          <Field key={name}>
            <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
            <DatePicker
              id={fieldId}
              label={label}
              value={dates[name]}
              onChange={value => onChange({ ...dates, [name]: value })}
              invalid={!!error}
              describedBy={error ? `${id}-error` : undefined}
            />
          </Field>
        )
      })}
      {error && <p id={`${id}-error`} role='alert' className='text-sm text-destructive'>{error}</p>}
    </fieldset>
  )
}
