'use client'

import { RefreshCw } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminCollections, useAdminMovements } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { historyAccess, monthToDate } from '@/lib/admin/inventory-history'
import { useInventoryHistory } from '@/stores/hooks/use-inventory-history'
import { ChannelResults, HistoryLoading, MovementResults } from './history-results'
import { HistoryToolbar } from './history-toolbar'

export function InventoryHistory() {
  const access = useAdminAccess()
  const grants = historyAccess(access.error ? undefined : access.data?.data)
  const { reports, setReports, filters, page, setPage, period } = useInventoryHistory()
  const report = grants.reports && (reports || !grants.movements)
  const dates = period ?? monthToDate()
  const query = useDebouncedValue(filters.q.trim())
  const pending = !report && !!filters.q.trim() && query !== filters.q.trim()
  const movements = useAdminMovements(grants.movements && !report && !pending ? filters : null, page)
  const collections = useAdminCollections(report ? dates : null)
  const current = report ? collections : movements
  const error = access.error ?? current.error
  const denied = error?.status === 401 || error?.status === 403
  const busy = pending || current.isValidating || access.isLoading
  const visible = !denied && !pending && !access.error
  const entries = visible && !report && grants.movements ? movements.data?.data : undefined
  const rows = visible && report ? collections.data?.data : undefined

  function refresh() {
    const read = access.error ? access : current
    void read.mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <AdminPageHeader
          title='Inventory history'
          description={report ? 'Reconcile gross collections by payment channel.' : 'Review physical stock changes and related payments in Lagos time.'}
        />
        {(grants.movements || grants.reports) && (
          <Button variant='outline' className='h-10' disabled={busy} onClick={refresh}>
            <RefreshCw aria-hidden='true' />
            {busy ? 'Refreshing…' : 'Refresh'}
          </Button>
        )}
      </div>
      {grants.movements && grants.reports && (
        <div role='group' aria-label='History view' className='flex flex-wrap gap-2'>
          <Button variant={report ? 'outline' : 'default'} aria-pressed={!report} onClick={() => setReports(false)}>
            Stock movements
          </Button>
          <Button variant={report ? 'default' : 'outline'} aria-pressed={report} onClick={() => setReports(true)}>
            Channel collections
          </Button>
        </div>
      )}
      {!denied && (grants.movements || grants.reports) && (
        <div className='grid gap-3'>
          {report && <p className='text-sm'>Receipt dates · {dates.date_from} to {dates.date_to} (Lagos)</p>}
          <HistoryToolbar key={report ? 'channels' : 'movements'} reportPeriod={report ? dates : undefined} />
        </div>
      )}
      <ApiFeedback error message={error?.message} isRetrying={busy} onRetry={refresh} />
      {error && (entries || rows) && <p role='status'>The last refresh failed. These figures may be outdated.</p>}
      {!error && !busy && !grants.movements && !grants.reports && <p role='status'>Inventory history access is required.</p>}
      {!entries && !rows && !error && busy && <HistoryLoading />}
      {entries && <MovementResults data={entries} onPage={setPage} busy={busy} />}
      {rows && <ChannelResults rows={rows} />}
    </div>
  )
}
