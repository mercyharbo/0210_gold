import { Search } from 'lucide-react'
import { Filter } from '@/components/admin/inventory-filter'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { channels, invalidDates, statuses } from '@/lib/admin/sale-history'
import { useSaleFilters } from '@/stores/hooks/use-sale-history'

function choices<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map(key => ({ key, label: labels[key] }))
}

const channelOptions = choices(channels)
const statusOptions = choices(statuses)

export function SalesToolbar() {
  const { filters, setFilters, reset } = useSaleFilters()
  const invalid = invalidDates(filters)

  return (
    <section aria-label='Filter sales' className='grid min-w-0 gap-3'>
      <div className='grid min-w-0 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4'>
        <div className='relative @lg:col-span-2'>
          <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
          <Input
            type='search'
            className='h-10 pl-9'
            placeholder='Search by reference, product or SKU'
            aria-label='Search by sale reference, product or SKU'
            maxLength={100}
            value={filters.q}
            onChange={event => setFilters({ q: event.target.value })}
          />
        </div>
        <Filter
          label='Sales channel'
          all='All channels'
          choices={channelOptions}
          value={filters.channel}
          onChange={channel => setFilters({ channel })}
        />
        <Filter
          label='Payment status'
          all='All statuses'
          choices={statusOptions}
          value={filters.status}
          onChange={status => setFilters({ status })}
        />
      </div>
      <div className='flex flex-wrap items-end gap-3 text-sm'>
        <label className='grid min-w-0 flex-1 gap-1.5 basis-40 @4xl:flex-none'>
          From
          <Input
            type='date'
            className='h-10'
            value={filters.date_from}
            onChange={event => setFilters({ date_from: event.target.value })}
          />
        </label>
        <label className='grid min-w-0 flex-1 gap-1.5 basis-40 @4xl:flex-none'>
          To
          <Input
            type='date'
            className='h-10'
            aria-invalid={invalid}
            aria-describedby={invalid ? 'sale-date-error' : undefined}
            value={filters.date_to}
            onChange={event => setFilters({ date_to: event.target.value })}
          />
        </label>
        <label className='flex min-h-10 items-center gap-2'>
          <Checkbox
            checked={filters.outstanding_only}
            onCheckedChange={checked => setFilters({ outstanding_only: checked === true })}
          />
          Outstanding balances only
        </label>
        <Button variant='ghost' className='h-10' onClick={reset}>Clear filters</Button>
      </div>
      {invalid && (
        <p id='sale-date-error' role='alert' className='text-sm text-destructive'>
          Choose an end date on or after the start date.
        </p>
      )}
    </section>
  )
}
