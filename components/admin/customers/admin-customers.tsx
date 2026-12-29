'use client'

import { RefreshCw } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { useAdminCustomers, useAdminCustomerMetrics } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { adminCustomersQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { CustomersView } from './customers-view'
import { DirectoryMetrics } from './directory-metrics'
import { CustomerToolbar } from './customer-toolbar'

export function AdminCustomers() {
  const { search, page, buyer, sort, direction, setPage } = useStoreAdminCustomers()
  const debouncedSearch = useDebouncedValue(search)
  const pending = search.trim() !== debouncedSearch.trim()
  const query = pending ? null : adminCustomersQuery(debouncedSearch, page, { buyer, sort, direction })
  const directory = useAdminCustomers(query)
  const metrics = useAdminCustomerMetrics()

  const denied = [directory.error, metrics.error].find(
    (error) => error?.status === 401 || error?.status === 403,
  )
  const busy = directory.isValidating || metrics.isValidating

  function refresh() {
    void Promise.allSettled([directory.mutate(), metrics.mutate()])
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6 print:hidden'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <AdminPageHeader title='Customers' />
        <Button variant='outline' className='h-10' disabled={busy || pending} onClick={refresh}>
          <RefreshCw aria-hidden='true' />
          {busy ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      {!denied && (
        <>
          <DirectoryMetrics
            metrics={metrics.data?.data}
            busy={metrics.isValidating}
            error={metrics.error?.message}
            onRetry={refresh}
          />
          <CustomerToolbar />
        </>
      )}

      <CustomersView
        data={denied || pending ? undefined : directory.data?.data}
        isLoading={!denied && (pending || directory.isLoading)}
        busy={directory.isValidating || pending}
        error={denied?.message ?? (pending ? undefined : directory.error?.message)}
        hasSearch={Boolean(debouncedSearch.trim()) || buyer !== 'all'}
        onRetry={refresh}
        onPageChange={setPage}
      />
    </div>
  )
}
