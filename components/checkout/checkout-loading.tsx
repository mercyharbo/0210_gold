import { Skeleton } from '@/components/ui/skeleton'

export function CheckoutLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading checkout' className='mx-auto flex w-full max-w-screen-2xl flex-col gap-10 px-6 py-10 md:gap-14 lg:px-12'>
      <span className='sr-only'>Loading checkout...</span>
      <div aria-hidden='true' className='flex flex-col gap-5'>
        <Skeleton className='h-4 w-32 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-10 w-48 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-10 lg:grid-cols-3 lg:gap-12'>
        <div className='flex flex-col gap-8 lg:col-span-2'>
          <Skeleton className='h-6 w-60 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-7 w-44 rounded-none motion-reduce:animate-none' />
          <div className='grid gap-6 sm:grid-cols-2'>
            {[0, 1, 2, 3, 4, 5].map((field) => (
              <div key={field} className='flex flex-col gap-3'>
                <Skeleton className='h-4 w-28 rounded-none motion-reduce:animate-none' />
                <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
              </div>
            ))}
          </div>
          <Skeleton className='h-32 w-full rounded-none motion-reduce:animate-none' />
        </div>
        <div className='flex flex-col gap-6 bg-gray-50 p-6'>
          <Skeleton className='h-7 w-44 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
          {[0, 1, 2].map((row) => <Skeleton key={row} className='h-5 w-full rounded-none motion-reduce:animate-none' />)}
          <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}
