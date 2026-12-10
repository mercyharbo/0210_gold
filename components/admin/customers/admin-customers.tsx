'use client'

import { RefreshCw, Search } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAdminCustomers } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { adminCustomersQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { CustomersView } from './customers-view'

export function AdminCustomers() {
  const { search, page, setSearch, setPage } = useStoreAdminCustomers()
  const debouncedSearch = useDebouncedValue(search)
  const { data, error, isLoading, isValidating, mutate } = useAdminCustomers(adminCustomersQuery(debouncedSearch, page))

  // Private records stay hidden once access is lost, even if SWR still holds them.
  const restricted = error?.status === 401 || error?.status === 403
  const customers = restricted ? undefined : data?.data

  function refresh() {
    void mutate().catch(() => undefined)
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Customers' description='Customer profiles and their account purchases.' />
        <Button variant='outline' className='h-10' disabled={isValidating} onClick={refresh}>
          <RefreshCw aria-hidden='true' /> Refresh
        </Button>
      </div>

      <div className='flex flex-wrap items-center justify-between gap-4'>
        <label className='relative w-full sm:max-w-sm'>
          <span className='sr-only'>Search customers by name, email or phone</span>
          <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
          <Input
            className='h-10 pl-10'
            placeholder='Search customers'
            maxLength={200}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {customers && (
          <p className='text-sm'>
            {customers.total.toLocaleString('en-NG')} {customers.total === 1 ? 'customer' : 'customers'}
          </p>
        )}
      </div>

      <CustomersView
        data={customers}
        isLoading={isLoading}
        busy={isValidating}
        error={error?.message}
        hasSearch={Boolean(debouncedSearch.trim())}
        onRetry={refresh}
        onPageChange={setPage}
      />
    </div>
  )
}
