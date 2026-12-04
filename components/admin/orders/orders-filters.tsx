'use client'

import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useStoreAdminOrders, useStoreOrderDatePicker } from '@/stores/hooks/use-admin-orders'
import { orderDateError } from '@/lib/commerce/admin-order-query'
import { OrderFilterSelect } from './order-filter-select'
import { OrderDateFilter } from './order-date-filter'

export function OrdersFilters() {
  const { filters, reset } = useStoreAdminOrders()
  const { setOpenDatePicker } = useStoreOrderDatePicker()
  const { status, fulfilment_status, checkout_type, date_from, date_to, sort } = filters
  const dateError = orderDateError(date_from, date_to)
  const count = [status, fulfilment_status, checkout_type, date_from || date_to, sort === 'newest' ? '' : sort].filter(Boolean).length

  return (
    <Sheet onOpenChange={(open) => { if (!open) setOpenDatePicker(null) }}>
      <SheetTrigger asChild>
        <Button variant='outline' className='h-10 rounded-md'>
          <SlidersHorizontal aria-hidden='true' data-icon='inline-start' />
          Filters{count > 0 ? ` (${count})` : ''}
        </Button>
      </SheetTrigger>
      <SheetContent
        side='right'
        className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md motion-reduce:animate-none motion-reduce:transition-none'
        overlayClassName='motion-reduce:animate-none'
      >
        <SheetHeader className='gap-2 border-b border-border p-6'>
          <SheetTitle>Filter orders</SheetTitle>
          <SheetDescription>Changes update the list immediately. Delivery filters apply to paid orders only.</SheetDescription>
        </SheetHeader>
        <FieldGroup className='min-h-0 flex-1 gap-5 overflow-y-auto p-6'>
          <OrderFilterSelect name='status' label='Payment status' options={[
            { value: '', label: 'All payment statuses' }, { value: 'awaiting_payment', label: 'Awaiting payment' },
            { value: 'paid', label: 'Payment confirmed' }, { value: 'payment_review', label: 'Payment needs review' },
            { value: 'cancelled', label: 'Cancelled' }, { value: 'expired', label: 'Payment window closed' },
          ]} />
          <OrderFilterSelect name='fulfilment_status' label='Delivery status' options={[
            { value: '', label: 'All delivery statuses' }, { value: 'unfulfilled', label: 'Awaiting preparation' },
            { value: 'processing', label: 'Preparing order' }, { value: 'shipped', label: 'Dispatched' },
            { value: 'delivered', label: 'Delivered' },
          ]} />
          <OrderFilterSelect name='checkout_type' label='Checkout type' options={[
            { value: '', label: 'All checkout types' }, { value: 'guest', label: 'Guest checkout' },
            { value: 'signed_in', label: 'Account checkout' },
          ]} />
          <OrderDateFilter name='date_from' label='From date' />
          <OrderDateFilter name='date_to' label='To date' error={dateError} />
          <OrderFilterSelect name='sort' label='Sort orders' options={[
            { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' },
            { value: 'total_asc', label: 'Total: low to high' }, { value: 'total_desc', label: 'Total: high to low' },
          ]} />
        </FieldGroup>
        <SheetFooter className='border-t border-border p-6'>
          <Button variant='outline' className='rounded-md' onClick={reset}>Reset filters</Button>
          <SheetClose asChild><Button disabled={Boolean(dateError)} className='rounded-md'>Done</Button></SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
