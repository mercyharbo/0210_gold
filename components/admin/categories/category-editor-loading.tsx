import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'

export function CategoryEditorLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading category form' className='flex min-w-0 flex-col gap-6'>
      <span className='sr-only'>Loading category form</span>
      <div aria-hidden='true' className='flex flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        <AdminLoadingHeading />
        <div className='grid items-start gap-6 lg:grid-cols-3'>
          <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
            <div className='flex flex-col gap-5 rounded-lg border border-border p-6'>
              <Skeleton className='h-5 w-40' /><Skeleton className='h-11 w-full' /><Skeleton className='h-11 w-full' /><Skeleton className='h-28 w-full' />
            </div>
            <div className='flex flex-col gap-5 rounded-lg border border-border p-6'>
              <Skeleton className='h-5 w-28' /><Skeleton className='h-44 w-full' />
            </div>
          </div>
          <div className='flex flex-col gap-5 rounded-lg border border-border p-6'>
            <Skeleton className='h-5 w-24' /><Skeleton className='h-10 w-full' /><Skeleton className='h-10 w-full' /><Skeleton className='h-11 w-full' />
          </div>
        </div>
      </div>
    </section>
  )
}
