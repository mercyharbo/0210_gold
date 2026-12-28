import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useStoreAdminOrders } from '@/stores/hooks/use-admin-orders'
import type { AdminOrderFilters } from '@/stores/admin-orders-ui'

type SelectName = Exclude<keyof AdminOrderFilters, 'page' | 'search' | 'date_from' | 'date_to'>

export function OrderFilterSelect<Name extends SelectName>({ name, label, options }: {
  name: Name
  label: string
  options: { value: AdminOrderFilters[Name]; label: string }[]
}) {
  const { filters, setFilter } = useStoreAdminOrders()

  function change(value: string) {
    const option = options.find((item) => (item.value || '__all__') === value)
    if (option) {
      setFilter(name, option.value)
    }
  }

  return (
    <Field>
      <FieldLabel htmlFor={`order-filter-${name}`}>{label}</FieldLabel>
      <Select value={filters[name] || '__all__'} onValueChange={change}>
        <SelectTrigger id={`order-filter-${name}`} size='md' className='h-10 w-full rounded-md'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value || '__all__'}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}
