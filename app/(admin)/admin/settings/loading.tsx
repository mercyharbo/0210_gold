import { Skeleton } from '@/components/ui/skeleton'

export default function Loading() {
  return (
    <div role='status' className='flex max-w-4xl flex-col gap-6 motion-reduce:[&_*]:animate-none'>
      <span className='sr-only'>Loading settings</span>
      <Skeleton className='h-7 w-28' />
      <Skeleton className='h-11 w-full max-w-sm' />
      <Skeleton className='h-44 w-full' />
    </div>
  )
}
