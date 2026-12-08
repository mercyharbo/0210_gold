import { ApiFeedback } from '@/components/ui/api-feedback'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import type { AdminCustomer } from '@/types/admin-customers'
import { CustomerInitials } from '../customer-review-shared'
import { CustomerSummary } from './customer-summary'
import { CustomersLoading } from './customers-loading'

export function CustomerDetailView({ customer, isLoading, error, hasRecord = false, onRetry }: {
  customer?: AdminCustomer; isLoading?: boolean; error?: string; hasRecord?: boolean; onRetry?: () => void
}) {
  if (!customer && isLoading) {
    return <CustomersLoading detail />
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      {error && hasRecord && <p className='text-sm'>The latest update failed. The details below may be out of date.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} />
      {customer && <>
        <div className='flex items-center gap-4'>
          <CustomerInitials name={customer.profile.name} />
          <div className='flex min-w-0 flex-col gap-1'>
            <h1 className='text-xl font-semibold wrap-anywhere'>{customer.profile.name || 'Name unavailable'}</h1>
            <p className='text-sm wrap-anywhere'>{customer.profile.id}</p>
          </div>
        </div>
        <div className='grid min-w-0 gap-6 lg:grid-cols-3'>
          <section className='flex min-w-0 flex-col gap-5 rounded-xl border border-border p-5' aria-labelledby='customer-information-title'>
            <h2 id='customer-information-title' className='text-base font-semibold'>Customer information</h2>
            <dl className='flex flex-col gap-5 text-sm'>
              <div className='flex flex-col gap-1'>
                <dt className='font-medium'>Email</dt><dd className='wrap-anywhere'>{customer.profile.email}</dd>
              </div>
              <div className='flex flex-col gap-1'>
                <dt className='font-medium'>Phone</dt><dd>{customer.profile.phone || 'Not provided'}</dd>
              </div>
              <div className='flex flex-col gap-1'>
                <dt className='font-medium'>Joined</dt><dd>{formatOrderDate(customer.profile.created_at)}</dd>
              </div>
            </dl>
          </section>
          <div className='flex flex-col justify-center gap-4 rounded-xl border border-border p-5 lg:col-span-2'>
            <h2 className='text-base font-semibold'>Account purchases</h2>
            <CustomerSummary customer={customer} />
            <p className='text-xs text-muted-foreground'>Paid total includes delivery. Guest purchases are not attached to this account.</p>
          </div>
        </div>
      </>}
    </div>
  )
}
