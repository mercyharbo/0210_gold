import { ApiFeedback } from '@/components/ui/api-feedback'
import type { AdminCustomerPage } from '@/types/admin-customers'
import { AdminRecordPagination } from '../customer-review-shared'
import { CustomerCard } from './customer-card'
import { CustomersLoading } from './customers-loading'

export function CustomersView({ data, isLoading, error, onRetry, onPageChange }: {
  data?: AdminCustomerPage; isLoading?: boolean; error?: string
  onRetry?: () => void; onPageChange: (page: number) => void
}) {
  if (!data && isLoading) {
    return <CustomersLoading contentOnly />
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <ApiFeedback error message={error} onRetry={onRetry} />
      {data && (data.items.length ? (
        <div className='grid gap-5 md:grid-cols-2 xl:grid-cols-3'>
          {data.items.map((customer) => <CustomerCard key={customer.profile.id} customer={customer} />)}
        </div>
      ) : <p className='rounded-xl border border-dashed border-border p-8 text-center text-sm'>No customers match your search.</p>)}
      {data && <AdminRecordPagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={onPageChange} />}
    </div>
  )
}
