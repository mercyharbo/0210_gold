import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type FilterProps<T extends string> = {
  label: string
  all: string
  value: T | ''
  choices: { key: T; label: string }[]
  onChange: (value: T | '') => void
}

export function Filter<T extends string>({ label, all, value, choices, onChange }: FilterProps<T>) {
  const selected = choices.find((choice) => choice.key === value)

  return (
    <Select
      value={value || '*'}
      onValueChange={(key) => onChange(choices.find((choice) => choice.key === key)?.key ?? '')}
    >
      <SelectTrigger size='md' aria-label={label} className='w-full min-w-0'>
        <SelectValue>{selected?.label ?? (value || all)}</SelectValue>
      </SelectTrigger>
      <SelectContent position='popper'>
        <SelectItem value='*'>{all}</SelectItem>
        {choices.map((choice) => (
          <SelectItem key={choice.key} value={choice.key}>{choice.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
