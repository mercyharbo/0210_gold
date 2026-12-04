import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'

export function CategoriesLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading categories' className='flex min-w-0 flex-col gap-6'>
      <span className='sr-only'>Loading categories</span>
      <div aria-hidden='true' className='flex min-w-0 flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        <AdminLoadingHeading />
        <Skeleton className='h-10 w-full sm:w-72' />
        <div className='overflow-x-auto'>
          <div className='flex min-w-2xl flex-col divide-y divide-border'>
            <Skeleton className='h-11 w-full rounded-none' />
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className='grid grid-cols-6 items-center gap-5 px-5 py-4'>
                <div className='col-span-2 flex items-center gap-3'>
                  <Skeleton className='size-12 shrink-0' /><Skeleton className='h-4 flex-1' />
                </div>
                {Array.from({ length: 4 }, (_, cell) => <Skeleton key={cell} className='h-5 w-full' />)}
              </div>
            ))}
          </div>
        </div>
        <Skeleton className='h-4 w-28' />
      </div>
    </section>
  )
}
