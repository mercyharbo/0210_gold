import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { refundLabels, statusOptions } from '@/lib/commerce/order-workflow'

export type RefundFilters = { status: keyof typeof refundLabels | ''; sort: 'newest' | 'oldest' }
export const defaults: RefundFilters = { status: '', sort: 'newest' }
const options = statusOptions(refundLabels, 'All refund statuses')

export function RefundFiltersSheet({ filters, change }: {
  filters: RefundFilters
  change: (filters: RefundFilters) => void
}) {
  const count = Number(Boolean(filters.status)) + Number(filters.sort !== defaults.sort)

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant='outline' className='h-10 rounded-md'>
          <SlidersHorizontal aria-hidden='true' />
          Filters{count > 0 && ` (${count})`}
        </Button>
      </SheetTrigger>
      <SheetContent className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md'>
        <SheetHeader className='border-b p-6'>
          <SheetTitle>Filter refunds</SheetTitle>
          <SheetDescription>Filters apply immediately. Sorting uses the original order date.</SheetDescription>
        </SheetHeader>
        <div className='flex flex-1 flex-col gap-5 overflow-y-auto p-6'>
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
        </div>
        <SheetFooter className='border-t p-6'>
          <Button variant='outline' className='h-10' onClick={() => change(defaults)}>Reset filters</Button>
          <SheetClose asChild><Button className='h-10'>Done</Button></SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
