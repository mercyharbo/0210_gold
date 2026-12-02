import { Skeleton } from '@/components/ui/skeleton'

export function CartLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading your bag' className='mx-auto flex w-full max-w-screen-2xl flex-col gap-10 px-6 py-10 md:gap-14 lg:px-12'>
      <span className='sr-only'>Loading your bag...</span>
      <div aria-hidden='true' className='flex flex-col gap-3'>
        <Skeleton className='h-10 w-40 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-52 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-10 lg:grid-cols-3 lg:gap-12'>
        <div className='flex flex-col divide-y divide-gray-200 lg:col-span-2'>
          {[0, 1].map((item) => (
            <div key={item} className='flex gap-5 py-6'>
              <Skeleton className='h-36 w-28 shrink-0 rounded-none motion-reduce:animate-none' />
              <div className='flex flex-1 flex-col gap-4'>
                <Skeleton className='h-6 w-3/4 rounded-none motion-reduce:animate-none' />
                <Skeleton className='h-4 w-1/2 rounded-none motion-reduce:animate-none' />
                <Skeleton className='h-10 w-28 rounded-none motion-reduce:animate-none' />
              </div>
            </div>
          ))}
        </div>
        <div className='flex flex-col gap-6 bg-gray-50 p-6'>
          <Skeleton className='h-7 w-44 rounded-none motion-reduce:animate-none' />
          {[0, 1, 2].map((row) => <Skeleton key={row} className='h-5 w-full rounded-none motion-reduce:animate-none' />)}
          <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}
