import { Skeleton } from '@/components/ui/skeleton'

export function GoldPricingLoading() {
  return (
    <div role='status' aria-busy='true' aria-label='Loading gold pricing'>
      <div aria-hidden='true' className='grid gap-4 motion-reduce:animate-none'>
        <Skeleton className='h-12 w-40 motion-reduce:animate-none' />
        <Skeleton className='h-24 w-full motion-reduce:animate-none' />
        <Skeleton className='h-72 w-full motion-reduce:animate-none' />
      </div>
    </div>
  )
}
