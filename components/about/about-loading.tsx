import { Skeleton } from '@/components/ui/skeleton'

export function AboutLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading About 0210 Gold' className='flex flex-col gap-12 pb-12 md:gap-16 md:pb-16'>
      <span className='sr-only'>Loading About 0210 Gold...</span>
      <Skeleton aria-hidden='true' className='aspect-video w-full rounded-none motion-reduce:animate-none' />
      <div aria-hidden='true' className='mx-auto flex w-full max-w-3xl flex-col gap-5 px-6'>
        <Skeleton className='h-10 w-60 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-8 w-4/5 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-5 w-48 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='mx-auto flex w-full max-w-3xl flex-col gap-12 px-6'>
        {[0, 1, 2].map((story) => (
          <div key={story} className='flex flex-col gap-5'>
            <Skeleton className='h-8 w-3/4 rounded-none motion-reduce:animate-none' />
            <Skeleton className='h-40 w-full rounded-none motion-reduce:animate-none' />
          </div>
        ))}
      </div>
      <div aria-hidden='true' className='mx-auto grid w-full max-w-6xl gap-6 px-6 md:grid-cols-2'>
        {[0, 1, 2, 3].map((portrait) => <Skeleton key={portrait} className='aspect-3/4 rounded-none motion-reduce:animate-none' />)}
      </div>
      <div aria-hidden='true' className='mx-auto flex w-full max-w-3xl flex-col gap-5 px-6'>
        <Skeleton className='h-8 w-3/4 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-20 w-full rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-12 w-44 rounded-none motion-reduce:animate-none' />
      </div>
    </section>
  )
}
