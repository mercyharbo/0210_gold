import { Skeleton } from '@/components/ui/skeleton'

export function ProductDetailsLoading() {
  return (
    <div className='flex flex-col gap-6' role='status' aria-label='Loading product details'>
      <Skeleton className='h-16 w-full max-w-xs' />
      <Skeleton className='h-72 w-full' />
      <Skeleton className='h-48 w-full' />
    </div>
  )
}
