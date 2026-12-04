import { Skeleton } from '@/components/ui/skeleton'

export function AdminLoadingHeading() {
  return (
    <div className='flex flex-wrap items-start justify-between gap-4'>
      <div className='flex flex-col gap-3'>
        <Skeleton className='h-8 w-40' />
        <Skeleton className='h-4 w-64 max-w-full' />
      </div>
      <Skeleton className='h-10 w-32 rounded-md' />
    </div>
  )
}
