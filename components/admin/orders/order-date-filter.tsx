import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { useStoreAdminOrders, useStoreOrderDatePicker } from '@/stores/hooks/use-admin-orders'

export function OrderDateFilter({ name, label, error }: {
  name: 'date_from' | 'date_to'
  label: string
  error?: string
}) {
  const { filters, setFilter } = useStoreAdminOrders()
  const { openDatePicker, setOpenDatePicker } = useStoreOrderDatePicker()

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={`order-filter-${name}`}>{label}</FieldLabel>
      <DatePicker
        id={`order-filter-${name}`}
        label={label}
        value={filters[name]}
        onChange={value => setFilter(name, value)}
        open={openDatePicker === name}
        onOpenChange={show => setOpenDatePicker(show ? name : null)}
        invalid={Boolean(error)}
        describedBy={error ? `${name}-error` : undefined}
      />
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </Field>
  )
}
