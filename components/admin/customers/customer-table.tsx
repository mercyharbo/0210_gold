import Link from 'next/link'
import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import type { AdminCustomer, CustomerControls } from '@/types/admin-customers'
import { CustomerInitials } from '../customer-review-shared'

export const columns = [
  ['name', 'Customer'],
  ['joined', 'Joined'],
  ['orders', 'Orders'],
  ['paid_orders', 'Paid orders'],
  ['paid_total', 'Paid total'],
] as const

function SortHeader({ field, label }: { field: CustomerControls['sort']; label: string }) {
  const { sort, direction, setSort } = useStoreAdminCustomers()
  const active = sort === field
  const ascending = direction === 'asc'
  const Icon = active ? (ascending ? ArrowUp : ArrowDown) : ArrowUpDown
  const nextAscending = active ? !ascending : field === 'name'

  return (
    <TableHead
      scope='col'
      aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}
      className='px-3 text-right text-foreground/75 first:w-1/3 first:text-left'
    >
      <button
        type='button'
        onClick={() => setSort(field, nextAscending ? 'asc' : 'desc')}
        className='inline-flex h-11 cursor-pointer items-center gap-1 hover:underline focus-visible:outline-2'
      >
        {label}
        <Icon aria-hidden='true' className={active ? 'size-4 text-primary' : 'size-3.5'} />
      </button>
    </TableHead>
  )
}

function CustomerRow({ customer }: { customer: AdminCustomer }) {
  const { profile, order_count, paid_order_count, paid_total } = customer
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle')
  const joined = formatOrderDate(profile.created_at)
  const amount = formatServerMoney(paid_total)
  const name = profile.name.trim() || profile.email

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(profile.id)
      setCopy('copied')
    } catch {
      setCopy('manual')
    }
  }

  return (
    <TableRow className='focus-within:bg-muted/40'>
      <TableCell className='px-2 whitespace-normal wrap-anywhere @4xl:px-3'>
        <div className='flex items-center gap-3'>
          <span aria-hidden='true' className='hidden @md:block'>
            <CustomerInitials name={name} />
          </span>
          <div className='flex min-w-0 flex-1 flex-col gap-1'>
            <Link
              href={`/admin/customers/${encodeURIComponent(profile.id)}`}
              className='flex min-h-11 flex-col justify-center gap-0.5 rounded-sm hover:underline focus-visible:outline-2'
            >
              <span className='font-medium'>{name}</span>
              {profile.name.trim() && <span className='text-xs text-foreground/70'>{profile.email}</span>}
            </Link>
            <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 @4xl:hidden'>
              <span className='text-xs'>Joined {joined}</span>
              <span className='text-xs'>{paid_order_count} paid of {order_count} orders</span>
              <span className='font-medium tabular-nums'>{amount} paid</span>
            </div>
            <span role='status' className={copy === 'manual' ? 'text-xs select-text' : 'sr-only'}>
              {copy === 'manual' && `Copy manually: ${profile.id}`}
              {copy === 'copied' && 'Reference copied.'}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className='hidden px-3 text-right @4xl:table-cell'>{joined}</TableCell>
      <TableCell className='hidden px-3 text-right @4xl:table-cell'>{order_count}</TableCell>
      <TableCell className='hidden px-3 text-right @4xl:table-cell'>{paid_order_count}</TableCell>
      <TableCell className='hidden px-3 text-right font-medium whitespace-normal wrap-anywhere @4xl:table-cell'>
        {amount}
      </TableCell>
      <TableCell className='w-14 px-1 text-right'>
        <Button
          aria-label={`Copy reference for ${name}`}
          title='Copy customer reference'
          className='size-11'
          variant='ghost'
          onClick={copyReference}
          onBlur={() => {
            if (copy === 'copied') {
              setCopy('idle')
            }
          }}
        >
          {copy === 'copied' ? <Check /> : <Copy />}
        </Button>
      </TableCell>
    </TableRow>
  )
}

export function CustomerTable({ customers }: { customers: AdminCustomer[] }) {
  return (
    <Table aria-label='Customer directory' className='table-fixed tabular-nums @4xl:table-auto'>
      <TableHeader className='hidden bg-muted/60 @4xl:table-header-group'>
        <TableRow>
          {columns.map(([key, label]) => <SortHeader key={key} field={key} label={label} />)}
          <TableHead scope='col' className='w-14 px-1'>
            <span className='sr-only'>Reference</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {customers.map((customer) => <CustomerRow key={customer.profile.id} customer={customer} />)}
      </TableBody>
    </Table>
  )
}
