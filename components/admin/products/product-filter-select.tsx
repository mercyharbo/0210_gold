import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Field, FieldLabel } from '@/components/ui/field'
import { useStoreAdminProductFilter } from '@/stores/hooks/use-admin-product-filters'

type SelectFilterName = 'category' | 'status' | 'label' | 'availability' | 'sort'

export function ProductFilterSelect({
  name,
  label,
  options,
  allLabel,
  helperText,
}: {
  name: SelectFilterName
  label: string
  options: { value: string; label: string }[]
  allLabel?: string
  helperText?: string
}) {
  const { value, setFilter } = useStoreAdminProductFilter(name)

  return (
    <Field>
      <FieldLabel htmlFor={`product-filter-${name}`}>{label}</FieldLabel>
      <Select
        value={value || '__all__'}
        onValueChange={(selected) => setFilter(name, selected === '__all__' ? '' : selected)}
      >
        <SelectTrigger id={`product-filter-${name}`} size='md' className='w-full rounded-md'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {name !== 'sort' && (
              <SelectItem value='__all__'>{allLabel ?? `All ${label.toLowerCase()}`}</SelectItem>
            )}
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {helperText && <p className='text-xs leading-5 text-gray-600'>{helperText}</p>}
    </Field>
  )
}
