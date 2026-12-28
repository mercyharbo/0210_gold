import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { refundLabels, statusOptions } from '@/lib/commerce/order-workflow'

export type RefundFilters = { status: keyof typeof refundLabels | ''; sort: 'newest' | 'oldest' }
export const defaults: RefundFilters = { status: '', sort: 'newest' }
const options = statusOptions(refundLabels, 'All refund statuses')

export function RefundFilterFields({ filters, change }: {
  filters: RefundFilters
  change: (filters: RefundFilters) => void
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor='refund-status'>Refund status</FieldLabel>
        <Select
          value={filters.status || 'all'}
          onValueChange={value => {
            const option = options.find(item => (item.value || 'all') === value)
            if (option) change({ ...filters, status: option.value })
          }}
        >
          <SelectTrigger id='refund-status' size='md' className='h-10 w-full'><SelectValue /></SelectTrigger>
          <SelectContent>
            {options.map(option => (
              <SelectItem key={option.value} value={option.value || 'all'}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor='refund-sort'>Order date</FieldLabel>
        <Select
          value={filters.sort}
          onValueChange={sort => {
            if (sort === 'newest' || sort === 'oldest') change({ ...filters, sort })
          }}
        >
          <SelectTrigger id='refund-sort' size='md' className='h-10 w-full'><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value='newest'>Newest first</SelectItem>
            <SelectItem value='oldest'>Oldest first</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </>
  )
}
