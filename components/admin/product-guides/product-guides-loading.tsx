import { Skeleton } from '@/components/ui/skeleton'

export function ProductGuidesLoading() {
  return (
    <div className='flex flex-col gap-6' role='status' aria-label='Loading product guides'>
      <Skeleton className='h-16 w-72' />
      <Skeleton className='h-12 w-full' />
      <Skeleton className='h-96 w-full' />
    </div>
  )
}
