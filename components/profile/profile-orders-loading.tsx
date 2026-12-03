import { Skeleton } from '@/components/ui/skeleton'

export function ProfileOrdersLoading() {
  return (
    <div role='status' aria-busy='true' className='flex flex-col gap-3'>
      <span className='sr-only'>Loading your orders...</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden='true' className='grid gap-4 border border-gray-200 p-4 md:grid-cols-3'>
          <div className='flex flex-col gap-2'>
            <Skeleton className='h-5 w-4/5 motion-reduce:animate-none' />
            <Skeleton className='h-4 w-1/2 motion-reduce:animate-none' />
          </div>
          <Skeleton className='h-7 w-40 motion-reduce:animate-none' />
          <Skeleton className='h-9 w-28 md:justify-self-end motion-reduce:animate-none' />
        </div>
      ))}
    </div>
  )
}

export function ProfileOrderDetailsLoading() {
  return (
    <div role='status' aria-busy='true' className='flex flex-col gap-6'>
      <span className='sr-only'>Loading order details...</span>
      <div aria-hidden='true' className='flex flex-col gap-6'>
        <Skeleton className='h-7 w-3/4 motion-reduce:animate-none' />
        <Skeleton className='h-24 w-full motion-reduce:animate-none' />
        <Skeleton className='h-48 w-full motion-reduce:animate-none' />
        <Skeleton className='h-28 w-full motion-reduce:animate-none' />
      </div>
    </div>
  )
}
