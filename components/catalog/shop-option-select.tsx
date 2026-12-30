import { useController, type Control } from 'react-hook-form'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { BrowseQuery } from '@/lib/catalog/browse-query'
import { formatKaratLabel, namedSizeOptions } from '@/lib/products/product-options'

type OptionName = 'gold_karat' | 'color' | 'size'

function labelFor(name: OptionName, value: string) {
  if (name === 'gold_karat') return formatKaratLabel(value)
  if (name === 'size' && value !== 'one size') return value.toUpperCase()
  return value[0].toUpperCase() + value.slice(1)
}

function sizeOrder(value: string) {
  const index = namedSizeOptions.findIndex((size) => size === value)
  return index < 0 ? namedSizeOptions.length + Number(value) : index
}

export function ShopOptionSelect({ control, name, label, all, values }: {
  control: Control<BrowseQuery>
  name: OptionName
  label: string
  all: string
  values: readonly string[]
}) {
  const { field: { value: selected, onChange, ref } } = useController({ control, name })
  const choices = new Set(values)

  // Keep filters from older shared links visible until cleared.
  if (selected) choices.add(selected)
  if (!choices.size) return null

  const ordered = [...choices].sort((a, b) => name === 'size'
    ? sizeOrder(a) - sizeOrder(b)
    : a.localeCompare(b, 'en', { numeric: true }))

  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Select
        value={selected || 'all'}
        onValueChange={(value) => onChange(value === 'all' ? '' : value)}
      >
        <SelectTrigger id={name} ref={ref} size='lg' className='w-full rounded-none'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value='all'>{all}</SelectItem>
          {ordered.map((value) => (
            <SelectItem key={value} value={value}>
              {labelFor(name, value)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
