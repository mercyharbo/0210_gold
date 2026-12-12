import { ArrowDown, ArrowUp, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { columns } from './customer-table'

const buyers = [
  ['all', 'All customers'],
  ['unpaid', 'No paid orders'],
  ['paying', 'Paying customers'],
  ['once', 'One paid order'],
  ['repeat', 'Repeat buyers'],
] as const

export function CustomerToolbar() {
  const { buyer, setBuyer, search, setSearch, sort, direction, setSort } = useStoreAdminCustomers()
  const ascending = direction === 'asc'

  return (
    <div className='flex flex-wrap gap-3'>
      <div className='relative w-full @xl:w-auto @xl:flex-1'>
        <Search aria-hidden='true' className='absolute top-3.5 left-3 size-4' />
        <Input
          aria-label='Search customers by name, email or phone'
          placeholder='Search name, email or phone'
          className='h-11 px-10 placeholder:text-foreground/65'
          maxLength={200}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <Button
            aria-label='Clear search'
            variant='ghost'
            className='absolute top-0 right-0 size-11'
            onClick={() => setSearch('')}
          >
            <X aria-hidden='true' />
          </Button>
        )}
      </div>
      <select
        aria-label='Filter customers by paid orders'
        className='h-11 w-full rounded-lg border border-input bg-background px-3 text-sm @xl:w-auto'
        value={buyer}
        onChange={(event) => {
          const selected = buyers.find(([key]) => key === event.target.value)
          if (selected) {
            setBuyer(selected[0])
          }
        }}
      >
        {buyers.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <div className='flex w-full gap-2 @4xl:hidden'>
        <select
          aria-label='Sort customers by'
          className='h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm'
          value={sort}
          onChange={(event) => {
            const column = columns.find(([key]) => key === event.target.value)
            if (column) {
              setSort(column[0], column[0] === 'name' ? 'asc' : 'desc')
            }
          }}
        >
          {columns.map(([key, label]) => <option key={key} value={key}>Sort by {label.toLowerCase()}</option>)}
        </select>
        <Button
          variant='outline'
          aria-label={ascending ? 'Ascending, switch to descending' : 'Descending, switch to ascending'}
          className='size-11'
          onClick={() => setSort(sort, ascending ? 'desc' : 'asc')}
        >
          {ascending ? <ArrowUp /> : <ArrowDown />}
        </Button>
      </div>
    </div>
  )
}
