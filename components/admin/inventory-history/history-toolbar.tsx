import { useState } from 'react'
import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Filter } from '@/components/admin/inventory-filter'
import { DateRangeFields } from '@/components/admin/date-range-fields'
import { kinds, type Entry, type Period } from '@/lib/admin/inventory-history'
import { useInventoryHistory } from '@/stores/hooks/use-inventory-history'

const choices = (Object.keys(kinds) as Entry['kind'][]).map(key => ({ key, label: kinds[key] }))

export function HistoryToolbar({ reportPeriod }: { reportPeriod?: Period }) {
  const { filters, setFilters, setPeriod, period } = useInventoryHistory()
  const [draft, setDraft] = useState<Period | null>(null)
  const { date_from, date_to } = draft ?? reportPeriod ?? filters
  const count = reportPeriod ? Number(!!period) : [filters.kind, filters.date_from, filters.date_to].filter(Boolean).length

  function change(dates: Period) {
    const { date_from, date_to } = dates
    if ((reportPeriod && (!date_from || !date_to)) || (date_from && date_to && date_from > date_to)) {
      setDraft(dates)
      return
    }
    setDraft(null)
    if (reportPeriod) setPeriod(dates)
    else setFilters(dates)
  }

  function reset() {
    setDraft(null)
    if (reportPeriod) setPeriod(null)
    else setFilters({ kind: '', date_from: '', date_to: '' })
  }

  return (
    <AdminFilterSheet
      title={reportPeriod ? 'Filter channel collections' : 'Filter stock movements'}
      search={filters.q}
      searchLabel='Search product, SKU, reference, receipt or ID'
      placeholder='Search product, SKU, reference or ID'
      onSearch={reportPeriod ? undefined : q => setFilters({ q })}
      activeCount={count}
      invalid={!!draft}
      onDismiss={() => setDraft(null)}
      onReset={reset}
    >
      {!reportPeriod && (
        <Filter
          label='Movement type'
          all='All movements'
          choices={choices}
          value={filters.kind}
          onChange={kind => setFilters({ kind })}
        />
      )}
      <DateRangeFields
        legend={reportPeriod ? 'Receipt date (Lagos)' : 'Movement date (Lagos)'}
        dates={{ date_from, date_to }}
        onChange={change}
        error={draft ? 'Choose a valid date range with the end on or after the start. Closing discards invalid dates.' : undefined}
      />
    </AdminFilterSheet>
  )
}
