import { Skeleton } from '@/components/ui/skeleton'

export function OrderConfirmationLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading order confirmation' className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <span className='sr-only'>Loading order confirmation...</span>
      <div aria-hidden='true' className='flex max-w-2xl flex-col gap-5'>
        <Skeleton className='size-8 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-10 w-3/4 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-6 border-y border-gray-200 py-6 sm:grid-cols-3'>
        {[0, 1, 2].map((detail) => <Skeleton key={detail} className='h-12 w-full rounded-none motion-reduce:animate-none' />)}
      </div>
      <div aria-hidden='true' className='grid gap-10 lg:grid-cols-3 lg:gap-12'>
        <div className='flex flex-col gap-6 lg:col-span-2'>
          <Skeleton className='h-7 w-40 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-32 w-full rounded-none motion-reduce:animate-none' />
          {[0, 1, 2].map((total) => <Skeleton key={total} className='h-5 w-full rounded-none motion-reduce:animate-none' />)}
        </div>
        <Skeleton className='h-64 w-full rounded-none motion-reduce:animate-none' />
      </div>
      <Skeleton aria-hidden='true' className='h-12 w-48 rounded-none motion-reduce:animate-none' />
    </section>
  )
}
