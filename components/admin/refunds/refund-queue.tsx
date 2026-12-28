'use client'

import { useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { OrdersLoading } from '@/components/admin/orders/orders-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAdminOrders } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { adminOrdersQuery } from '@/lib/commerce/admin-order-query'
import { initialOrderFilters } from '@/stores/admin-orders-ui'
import { defaults, RefundFiltersSheet, type RefundFilters } from './refund-filters'
import { RefundList } from './refund-list'

export function RefundQueue() {
  const [view, setView] = useState({ search: '', page: 1, filters: defaults })
  const { search, page, filters } = view
  const term = useDebouncedValue(search)
  const pending = search.trim() !== term.trim()
  const query = pending ? null : adminOrdersQuery({
    ...initialOrderFilters,
    acceptance_status: 'declined',
    refund_status: filters.status,
    sort: filters.sort,
    search: term,
    page,
  })
  const { data, error, isLoading, isValidating, mutate } = useAdminOrders(query, { keepPreviousData: false })
  const busy = pending || isLoading || isValidating
  const denied = error?.status === 401 || error?.status === 403
  const results = query && !denied ? data?.data : undefined
  const filtered = Boolean(filters.status || search.trim())

  function changeFilters(filters: RefundFilters) {
    setView({ search, page: 1, filters })
  }

  function refresh() {
    if (query) void mutate().catch(() => undefined)
  }

  return (
    <section aria-label='Refund management' className='@container flex min-w-0 flex-col gap-6 print:hidden'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Refunds' description='Track declined orders, Bachs updates and manual repayments.' />
        <Button variant='outline' className='h-10 rounded-md' onClick={refresh} disabled={busy}>
          <RefreshCw aria-hidden='true' />
          Refresh
        </Button>
      </div>
      <div className='flex min-w-0 items-center justify-between gap-3'>
        <div className='relative min-w-0 flex-1 sm:max-w-sm'>
          <Search aria-hidden='true' className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2' />
          <Input
            aria-label='Search refunds by order reference, customer name or email'
            placeholder='Search reference, name or email…'
            className='h-10 rounded-md pl-9'
            maxLength={200}
            value={search}
            onChange={event => setView({ filters, search: event.target.value, page: 1 })}
          />
        </div>
        <RefundFiltersSheet filters={filters} change={changeFilters} />
      </div>
      {query && error && (
        <div className='flex flex-col gap-2'>
          {results && <p role='status' className='text-sm'>Refresh failed. The cases below may have changed.</p>}
          <ApiFeedback error message={error.message} onRetry={refresh} isRetrying={busy} />
        </div>
      )}
      {!results && busy && !denied && <OrdersLoading rowsOnly />}
      {results && (
        <div aria-busy={busy} className='min-w-0 rounded-xl border'>
          {results.items.length ? <RefundList orders={results.items} /> : (
            <div className='flex flex-col items-center gap-3 p-8 text-center'>
              <p className='text-sm'>{results.total ? 'No cases on this page.' : filtered ? 'No matching refunds.' : 'No refund requests yet.'}</p>
              {filtered && (
                <Button variant='outline' onClick={() => setView({ search: '', page: 1, filters: defaults })}>
                  Clear search and filters
                </Button>
              )}
            </div>
          )}
          <div className='flex flex-wrap items-center justify-between gap-3 border-t p-4 text-xs'>
            <span role='status'>{results.total} {results.total === 1 ? 'case' : 'cases'}</span>
            <div className='flex flex-wrap items-center gap-3'>
              <Button
                size='sm'
                variant='outline'
                disabled={busy || results.page <= 1}
                onClick={() => setView({ ...view, page: results.page - 1 })}
              >
                Previous
              </Button>
              <span>Page {results.page} of {Math.max(1, Math.ceil(results.total / results.page_size))}</span>
              <Button
                size='sm'
                variant='outline'
                disabled={busy || results.page * results.page_size >= results.total}
                onClick={() => setView({ ...view, page: results.page + 1 })}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
