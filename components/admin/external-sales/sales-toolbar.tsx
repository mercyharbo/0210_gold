import { useState } from 'react'
import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Filter } from '@/components/admin/inventory-filter'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { channels, invalidDates, statuses } from '@/lib/admin/sale-history'
import type { SaleFilters } from '@/types/admin-sales'
import { useSaleFilters } from '@/stores/hooks/use-sale-history'

function choices<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map(key => ({ key, label: labels[key] }))
}

const channelOptions = choices(channels)
const statusOptions = choices(statuses)

type Dates = Pick<SaleFilters, 'date_from' | 'date_to'>

export function SalesToolbar() {
  const { filters, setFilters } = useSaleFilters()
  const [draft, setDraft] = useState<Dates | null>(null)

  const { date_from, date_to } = draft ?? filters
  const activeCount = [filters.channel, filters.status, filters.date_from, filters.date_to, filters.outstanding_only]
    .filter(Boolean).length

  function changeDates(dates: Dates) {
    if (invalidDates({ ...filters, ...dates })) {
      setDraft(dates)
      return
    }

    setDraft(null)
    setFilters(dates)
  }

  function resetFilters() {
    setDraft(null)
    setFilters({ channel: '', status: '', date_from: '', date_to: '', outstanding_only: false })
  }

  return (
    <AdminFilterSheet
      title='Filter external sales'
      search={filters.q}
      searchLabel='Search by sale reference, product or SKU'
      placeholder='Search by reference, product or SKU'
      onSearch={q => setFilters({ q })}
      activeCount={activeCount}
      invalid={!!draft}
      onDismiss={() => setDraft(null)}
      onReset={resetFilters}
    >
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
      <fieldset className='grid min-w-0 gap-3'>
        <legend className='pb-2 text-sm font-medium'>Sale date (Lagos)</legend>
        <label className='grid min-w-0 gap-2 text-sm'>
          From
          <Input
            type='date'
            className='h-10'
            value={date_from}
            onChange={event => changeDates({ date_from: event.target.value, date_to })}
          />
        </label>
        <label className='grid min-w-0 gap-2 text-sm'>
          To
          <Input
            type='date'
            className='h-10'
            aria-invalid={!!draft}
            aria-describedby={draft ? 'sale-date-error' : undefined}
            value={date_to}
            onChange={event => changeDates({ date_from, date_to: event.target.value })}
          />
        </label>
        {draft && (
          <p id='sale-date-error' role='alert' className='text-sm text-destructive'>
            Choose an end date on or after the start date. Closing discards invalid dates.
          </p>
        )}
      </fieldset>
      <label className='flex min-h-10 items-center gap-2 text-sm'>
        <Checkbox
          checked={filters.outstanding_only}
          onCheckedChange={checked => setFilters({ outstanding_only: checked === true })}
        />
        Outstanding balances only
      </label>
    </AdminFilterSheet>
  )
}
