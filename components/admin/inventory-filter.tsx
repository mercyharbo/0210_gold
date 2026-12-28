import { useId } from 'react'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type FilterProps<T extends string> = {
  label: string
  all: string
  value: T | ''
  choices: { key: T; label: string }[]
  onChange: (value: T | '') => void
}

export function Filter<T extends string>({ label, all, value, choices, onChange }: FilterProps<T>) {
  const id = useId()
  const selected = choices.find((choice) => choice.key === value)

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value || '*'}
        onValueChange={(key) => onChange(choices.find((choice) => choice.key === key)?.key ?? '')}
      >
        <SelectTrigger size='md' id={id} className='w-full min-w-0'>
          <SelectValue>{selected?.label ?? (value || all)}</SelectValue>
        </SelectTrigger>
        <SelectContent position='popper'>
          <SelectItem value='*'>{all}</SelectItem>
          {choices.map((choice) => (
            <SelectItem key={choice.key} value={choice.key}>{choice.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
