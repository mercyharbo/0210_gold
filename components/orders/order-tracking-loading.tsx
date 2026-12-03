import { Skeleton } from '@/components/ui/skeleton'

export function OrderTrackingResultLoading() {
  return (
    <div role='status' aria-busy='true' className='flex flex-col gap-6'>
      <span className='sr-only'>Loading your delivery updates...</span>
      <div aria-hidden='true' className='flex flex-col gap-4'>
        <Skeleton className='h-7 w-4/5 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-1/2 rounded-none motion-reduce:animate-none' />
        <div className='grid grid-cols-2 gap-2'>
          {[0, 1, 2, 3].map((step) => <Skeleton key={step} className='h-16 rounded-none motion-reduce:animate-none' />)}
        </div>
      </div>
    </div>
  )
}

export function OrderTrackingLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading order tracking' className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <span className='sr-only'>Loading order tracking...</span>
      <div aria-hidden='true' className='flex max-w-2xl flex-col gap-4'>
        <Skeleton className='h-10 w-64 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-10 lg:grid-cols-2 lg:gap-16'>
        <div className='flex flex-col gap-6'>
          {[0, 1].map((field) => (
            <div key={field} className='flex flex-col gap-3'>
              <Skeleton className='h-4 w-28 rounded-none motion-reduce:animate-none' />
              <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
            </div>
          ))}
          <Skeleton className='h-12 w-40 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-32 w-full rounded-none motion-reduce:animate-none' />
        </div>
        <div className='flex flex-col gap-6 bg-gray-50 p-6 md:p-8'>
          <Skeleton className='h-7 w-3/4 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
          {[0, 1, 2, 3].map((step) => (
            <div key={step} className='flex gap-5'>
              <Skeleton className='size-10 shrink-0 rounded-none motion-reduce:animate-none' />
              <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
