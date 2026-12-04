'use client'

import { RefreshCw, Search } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAdminOrders } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useStoreAdminOrders } from '@/stores/hooks/use-admin-orders'
import { adminOrdersQuery, orderDateError } from '@/lib/commerce/admin-order-query'
import { AdminOrdersTable } from './admin-orders-table'
import { OrdersFilters } from './orders-filters'
import { OrdersLoading } from './orders-loading'

export function AdminOrdersClient() {
  const { filters, setFilter, setPage, reset } = useStoreAdminOrders()
  const search = useDebouncedValue(filters.search)
  const dateError = orderDateError(filters.date_from, filters.date_to)
  const query = dateError ? null : adminOrdersQuery(filters, search)
  const { data, error, isLoading, isValidating, mutate } = useAdminOrders(query)
  const restricted = error?.status === 401 || error?.status === 403
  const results = restricted ? undefined : data?.data
  const busy = isLoading || isValidating
  const hasFilters = Boolean(search.trim() || filters.status || filters.fulfilment_status ||
    filters.checkout_type || filters.date_from || filters.date_to)

  function refresh() {
    if (query !== null) {
      void mutate().catch(() => undefined)
    }
  }

  if (isLoading && !results && !error) {
    return <OrdersLoading />
  }

  return (
    <section aria-label='Orders' className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Orders' description='Browse customer orders and their payment and delivery status.' />
        <Button variant='outline' disabled={busy || Boolean(dateError)} onClick={refresh} className='h-10 rounded-md'>
          <RefreshCw aria-hidden='true' />
          Refresh
        </Button>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='relative w-full sm:max-w-sm'>
          <Search aria-hidden='true' className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2' />
          <Input
            aria-label='Search orders by reference, customer name or email'
            placeholder='Search reference, name or email…'
            maxLength={200}
            value={filters.search}
            onChange={(event) => setFilter('search', event.target.value)}
            className='h-10 rounded-md pl-9'
          />
        </div>
        <OrdersFilters />
      </div>
      {dateError && <p role='alert' className='text-sm text-destructive'>{dateError} Open Filters to update the dates.</p>}
      {error && (
        <div className='flex flex-col gap-2'>
          {results && <p className='text-sm'>The latest update failed. Previous results remain below.</p>}
          <ApiFeedback error message={error.message} onRetry={refresh} isRetrying={busy} />
        </div>
      )}
      {results && (
        <div className='flex min-w-0 flex-col gap-4' aria-busy={busy}>
          {results.items.length ? <AdminOrdersTable orders={results.items} /> : (
            <div className='flex flex-col items-center gap-3 rounded-lg border border-border px-5 py-12 text-center'>
              <h2 className='text-base font-semibold'>
                {results.total > 0 ? 'No orders on this page.' : hasFilters ? 'No matching orders.' : 'No orders yet.'}
              </h2>
              <p className='text-sm'>
                {results.total > 0 ? 'Use Previous to return to an earlier page.'
                  : hasFilters ? 'Adjust or reset your filters to try again.' : 'Orders will appear here after checkout.'}
              </p>
              {hasFilters && <Button variant='outline' className='rounded-md' onClick={reset}>Reset filters</Button>}
            </div>
          )}
          <div className='flex flex-wrap items-center justify-between gap-4 border-t border-border px-4 py-4 text-xs'>
            <span>{results.total.toLocaleString('en-NG')} {results.total === 1 ? 'order' : 'orders'}</span>
            <div className='flex items-center gap-3'>
              <Button variant='outline' size='sm' disabled={results.page === 1 || busy || Boolean(dateError)} onClick={() => setPage(results.page - 1)}>Previous</Button>
              <span>Page {results.page} of {Math.max(1, Math.ceil(results.total / results.page_size))}</span>
              <Button variant='outline' size='sm' disabled={results.page * results.page_size >= results.total || busy || Boolean(dateError)} onClick={() => setPage(results.page + 1)}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
