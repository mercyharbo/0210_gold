import { Skeleton } from '@/components/ui/skeleton'

export function ContactLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading Contact' className='mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-12 md:gap-16 md:py-16'>
      <span className='sr-only'>Loading Contact...</span>
      <div aria-hidden='true' className='flex max-w-2xl flex-col gap-5'>
        <Skeleton className='h-10 w-48 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-12 lg:grid-cols-2 lg:gap-16'>
        <div className='flex flex-col gap-8'>
          <Skeleton className='h-8 w-44 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-20 w-full rounded-none motion-reduce:animate-none' />
          <div className='grid gap-6 sm:grid-cols-2'>
            {[0, 1, 2, 3].map((method) => <Skeleton key={method} className='h-32 w-full rounded-none motion-reduce:animate-none' />)}
          </div>
          <Skeleton className='h-28 w-full rounded-none motion-reduce:animate-none' />
        </div>
        <div className='flex flex-col gap-6 bg-gray-50 p-6 md:p-8'>
          <Skeleton className='h-8 w-3/4 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
          {[0, 1, 2].map((field) => <Skeleton key={field} className='h-20 w-full rounded-none motion-reduce:animate-none' />)}
          <Skeleton className='h-36 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-12 w-40 rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}
