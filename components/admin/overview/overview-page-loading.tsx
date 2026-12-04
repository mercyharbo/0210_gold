import { Skeleton } from '@/components/ui/skeleton'
import { AdminLoadingHeading } from '@/components/admin/loading/admin-loading-heading'
import { OverviewLoading } from './overview-loading'

export function OverviewPageLoading() {
  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <div aria-hidden='true' className='flex flex-col gap-5 motion-reduce:[&_*]:animate-none'>
        <AdminLoadingHeading /><Skeleton className='h-4 w-72 max-w-full' />
      </div>
      <OverviewLoading />
    </div>
  )
}
