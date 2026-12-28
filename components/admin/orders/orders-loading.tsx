import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'

export function OrdersLoading({ rowsOnly = false }: { rowsOnly?: boolean }) {
  return (
    <section role='status' aria-busy='true' aria-label='Loading orders' className='@container grid min-w-0 gap-6'>
      <span className='sr-only'>Loading orders</span>
      <div aria-hidden='true' className='grid min-w-0 gap-6 motion-reduce:[&_*]:animate-none'>
        {!rowsOnly && (
          <>
            <AdminLoadingHeading />
            <div className='flex justify-between gap-3'>
              <Skeleton className='h-10 flex-1 sm:max-w-sm' />
              <Skeleton className='h-10 w-28' />
            </div>
          </>
        )}
        <div className='divide-y rounded-xl border'>
          <Skeleton className='hidden h-11 rounded-none @5xl:block' />
          {Array.from({ length: 5 }, (_, row) => (
            <div key={row} className='grid gap-4 p-4 @lg:grid-cols-2 @5xl:grid-cols-5'>
              {Array.from({ length: 5 }, (_, cell) => <Skeleton key={cell} className='h-8 w-full' />)}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
