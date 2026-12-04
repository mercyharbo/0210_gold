import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'

export function ProductsLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading products' className='flex min-w-0 flex-col gap-6'>
      <span className='sr-only'>Loading products</span>
      <div aria-hidden='true' className='flex min-w-0 flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        <AdminLoadingHeading />
        <div className='flex flex-wrap justify-between gap-3'>
          <Skeleton className='h-10 w-full sm:w-72' /><Skeleton className='h-10 w-28' />
        </div>
        <div className='overflow-x-auto'>
          <div className='flex min-w-2xl flex-col divide-y divide-border'>
            <Skeleton className='h-11 w-full rounded-none' />
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className='grid grid-cols-7 items-center gap-5 px-5 py-4'>
                <div className='col-span-2 flex items-center gap-3'>
                  <Skeleton className='size-12 shrink-0 rounded-md' />
                  <div className='flex flex-1 flex-col gap-2'><Skeleton className='h-4 w-full' /><Skeleton className='h-3 w-24' /></div>
                </div>
                {Array.from({ length: 5 }, (_, cell) => <Skeleton key={cell} className='h-5 w-full' />)}
              </div>
            ))}
          </div>
        </div>
        <div className='flex flex-wrap justify-between gap-4'><Skeleton className='h-4 w-24' /><Skeleton className='h-8 w-64' /></div>
      </div>
    </section>
  )
}
