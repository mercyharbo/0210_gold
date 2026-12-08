import { ApiFeedback } from '@/components/ui/api-feedback'
import type { AdminCustomerPage } from '@/types/admin-customers'
import { AdminRecordPagination } from '../customer-review-shared'
import { CustomerCard } from './customer-card'
import { CustomersLoading } from './customers-loading'

export function CustomersView({ data, isLoading, busy = false, error, hasSearch = false, onRetry, onPageChange }: {
  data?: AdminCustomerPage; isLoading?: boolean; busy?: boolean; error?: string; hasSearch?: boolean
  onRetry?: () => void; onPageChange: (page: number) => void
}) {
  if (!data && isLoading) {
    return <CustomersLoading contentOnly />
  }

  const emptyMessage = data && data.total > 0 ? 'No customers on this page. Use Previous to go back.'
    : hasSearch ? 'No customers match your search.' : 'No customers yet.'

  return (
    <div className='flex min-w-0 flex-col gap-6' aria-busy={busy}>
      {error && (
        <div className='flex flex-col gap-2'>
          {data && <p className='text-sm'>The latest update failed. Previous results remain below.</p>}
          <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
        </div>
      )}
      {data && (data.items.length ? (
        <div className='grid gap-5 md:grid-cols-2 xl:grid-cols-3'>
          {data.items.map((customer) => <CustomerCard key={customer.profile.id} customer={customer} />)}
        </div>
      ) : <p className='rounded-xl border border-dashed border-border p-8 text-center text-sm'>{emptyMessage}</p>)}
      {data && (
        <AdminRecordPagination
          label='Customer pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={onPageChange}
        />
      )}
    </div>
  )
}
