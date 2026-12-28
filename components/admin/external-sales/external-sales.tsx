'use client'

import { Plus, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminSaleHistory } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { invalidDates } from '@/lib/admin/sale-history'
import type { HistoryPage } from '@/lib/validations/admin-sales'
import { useSaleFilters, useSalePage } from '@/stores/hooks/use-sale-history'
import { SalesTable } from './sales-table'
import { SalesToolbar } from './sales-toolbar'
import { SalesLoading, SalesTotals } from './sales-totals'

function SalesResults({ data, busy, showNames }: { data: HistoryPage; busy: boolean; showNames: boolean }) {
  const { filters, reset } = useSaleFilters()
  const { setPage } = useSalePage()
  const filtered = Object.values(filters).some(Boolean)

  if (!data.items.length) {
    const pastEnd = data.page > 1 && data.total > 0

    return (
      <div className='grid justify-items-center gap-4 rounded-xl border p-8 text-center text-sm'>
        <p role='status'>
          {pastEnd ? 'This page is empty.' : filtered ? 'No sales match your filters.' : 'No external sales recorded yet.'}
        </p>
        {pastEnd && <Button variant='outline' onClick={() => setPage(1)}>Go to first page</Button>}
        {!pastEnd && filtered && <Button variant='outline' onClick={reset}>Clear filters</Button>}
      </div>
    )
  }

  const items = showNames ? data.items : data.items.map(sale => ({ ...sale, customer: null }))

  return (
    <section aria-busy={busy} className='grid min-w-0 gap-4'>
      <p role='status' className='text-sm font-medium'>
        {data.total.toLocaleString('en-NG')} {data.total === 1 ? 'sale' : 'sales'}
      </p>
      <SalesTable items={items} />
      {data.total > data.page_size && (
        <AdminRecordPagination
          label='External sales pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={setPage}
        />
      )}
    </section>
  )
}

export function ExternalSales() {
  const access = useAdminAccess()
  const { filters } = useSaleFilters()
  const { page } = useSalePage()
  const query = useDebouncedValue(filters.q.trim())
  const pending = !!filters.q.trim() && query !== filters.q.trim()
  const invalid = invalidDates(filters)
  const grants = access.error ? undefined : access.data?.data
  const allowed = canOpenAdminPage(grants, '/admin/inventory/sales')
  const enabled = allowed && !invalid && !pending
  const request = useAdminSaleHistory(enabled ? { ...filters, q: filters.q.trim() } : null, page)
  const denied = request.error?.status === 401 || request.error?.status === 403
  const canRecord = allowed && !denied && canOpenAdminPage(grants, '/admin/inventory/record-sale')
  const data = enabled && !denied ? request.data?.data : undefined
  const busy = pending || request.isValidating
  const error = access.error ?? (enabled ? request.error : undefined)

  function refresh() {
    const read = access.error ? access : request
    void read.mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <AdminPageHeader
          title='External sales'
          description='Review offline, Instagram and WhatsApp sales and follow up on outstanding balances.'
        />
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' className='h-10' disabled={!enabled || busy} onClick={refresh}>
            <RefreshCw aria-hidden='true' />
            {busy ? 'Refreshing…' : 'Refresh'}
          </Button>
          {canRecord && (
            <Button asChild className='h-10'>
              <Link href='/admin/inventory/record-sale'>
                <Plus aria-hidden='true' />
                Record sale
              </Link>
            </Button>
          )}
        </div>
      </div>
      {allowed && !denied && (
        <>
          {(data || (busy && !invalid)) && <SalesTotals summary={data?.summary} />}
          <SalesToolbar />
        </>
      )}
      {error && data && <p role='status' className='text-sm'>The last refresh failed. Balances may be outdated.</p>}
      <ApiFeedback error message={error?.message} isRetrying={busy} onRetry={refresh} />
      {!data && !invalid && !error && (busy || access.isLoading) && <SalesLoading rowsOnly />}
      {data && <SalesResults data={data} busy={busy} showNames={canRecord} />}
    </div>
  )
}
