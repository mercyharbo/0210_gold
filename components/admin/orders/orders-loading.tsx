import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'

export function OrdersLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading orders' className='flex min-w-0 flex-col gap-6'>
      <span className='sr-only'>Loading orders</span>
      <div aria-hidden='true' className='flex min-w-0 flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        <AdminLoadingHeading />
        <div className='flex flex-wrap justify-between gap-3'>
          <Skeleton className='h-10 w-full sm:w-80' /><Skeleton className='h-10 w-28' />
        </div>
        <div className='overflow-x-auto'>
          <div className='flex min-w-5xl flex-col divide-y divide-border'>
            <Skeleton className='h-11 w-full rounded-none' />
            {Array.from({ length: 5 }, (_, row) => (
              <div key={row} className='grid grid-cols-8 items-center gap-5 px-4 py-5'>
                {Array.from({ length: 8 }, (_, cell) => <Skeleton key={cell} className='h-5 w-full' />)}
              </div>
            ))}
          </div>
        </div>
        <div className='flex flex-wrap justify-between gap-4'><Skeleton className='h-4 w-28' /><Skeleton className='h-8 w-64' /></div>
      </div>
    </section>
  )
}
