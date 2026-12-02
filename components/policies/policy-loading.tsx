import { Skeleton } from '@/components/ui/skeleton'

export function PolicyLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading policy' className='mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-12 md:gap-12 md:py-16'>
      <span className='sr-only'>Loading policy...</span>
      <div aria-hidden='true' className='flex flex-col gap-5'>
        <Skeleton className='h-10 w-3/4 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-44 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
      </div>
      {[0, 1, 2, 3].map((section) => (
        <div key={section} aria-hidden='true' className='flex flex-col gap-4'>
          <Skeleton className='h-6 w-1/2 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-16 w-11/12 rounded-none motion-reduce:animate-none' />
        </div>
      ))}
    </section>
  )
}
