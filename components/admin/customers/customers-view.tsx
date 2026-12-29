import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import type { AdminCustomerPage } from '@/types/admin-customers'
import { AdminRecordPagination } from '../customer-review-shared'
import { CustomerTable } from './customer-table'
import { CustomersLoading } from './customers-loading'

type Props = {
  data?: AdminCustomerPage
  isLoading?: boolean
  busy?: boolean
  error?: string
  hasSearch?: boolean
  onRetry: () => void
  onPageChange: (page: number) => void
}

export function CustomersView({ data, isLoading, busy, error, hasSearch, onRetry, onPageChange }: Props) {
  if (!data && isLoading) {
    return <CustomersLoading contentOnly />
  }

  return (
    <div className='flex min-w-0 flex-col gap-4' aria-busy={busy}>
      {error && data && <p className='text-sm'>The latest update failed. Previous results remain below.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
      {data && (data.items.length ? (
        <>
          <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
            <p role='status' className='font-medium'>
              {data.total.toLocaleString('en-NG')} {data.total === 1 ? 'customer' : 'customers'}
            </p>
            <p className='text-xs text-foreground/75'>Purchase totals include delivery and exclude guest, pending and declined orders.</p>
          </div>
          <CustomerTable customers={data.items} />
          {data.total > data.page_size && (
            <AdminRecordPagination
              label='Customer pages'
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              disabled={busy}
              onPageChange={onPageChange}
            />
          )}
        </>
      ) : (
        <div role='status' className='flex flex-col items-center gap-3 py-12 text-center text-sm'>
          {data.page > 1 ? (
            <>
              <p>This page has no customers.</p>
              <Button variant='outline' onClick={() => onPageChange(1)}>Return to first page</Button>
            </>
          ) : hasSearch ? (
            <>
              <p>No customers match your search and filters.</p>
              <p>Try another search or reset the filters in Filters.</p>
            </>
          ) : (
            <p>No customers yet. New customer accounts will appear here.</p>
          )}
        </div>
      ))}
    </div>
  )
}
