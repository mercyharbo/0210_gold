import { format, isValid, parseISO } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useStoreAdminOrders, useStoreOrderDatePicker } from '@/stores/hooks/use-admin-orders'

export function OrderDateFilter({ name, label, error }: {
  name: 'date_from' | 'date_to'
  label: string
  error?: string
}) {
  const { filters, setFilter } = useStoreAdminOrders()
  const { openDatePicker, setOpenDatePicker } = useStoreOrderDatePicker()
  const parsed = filters[name] ? parseISO(filters[name]) : undefined
  const selected = parsed && isValid(parsed) ? parsed : undefined

  function selectDate(date: Date | undefined) {
    setFilter(name, date ? format(date, 'yyyy-MM-dd') : '')
    setOpenDatePicker(null)
  }

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={`order-filter-${name}`}>{label}</FieldLabel>
      <Popover open={openDatePicker === name} onOpenChange={(open) => setOpenDatePicker(open ? name : null)}>
        <PopoverTrigger asChild>
          <Button
            id={`order-filter-${name}`}
            variant='outline'
            className='h-10 w-full justify-start rounded-md font-normal'
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${name}-error` : undefined}
          >
            <CalendarIcon aria-hidden='true' data-icon='inline-start' />
            {selected ? format(selected, 'd MMM yyyy') : 'Select date'}
          </Button>
        </PopoverTrigger>
        <PopoverContent align='start' className='w-auto p-0'>
          <Calendar mode='single' selected={selected} defaultMonth={selected} onSelect={selectDate} autoFocus />
          <div className='border-t border-border p-2'>
            <Button variant='ghost' className='w-full rounded-md' disabled={!selected} onClick={() => selectDate(undefined)}>Clear date</Button>
          </div>
        </PopoverContent>
      </Popover>
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </Field>
  )
}
