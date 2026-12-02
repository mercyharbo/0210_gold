import { Skeleton } from '@/components/ui/skeleton'

export function FaqLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading frequently asked questions' className='mx-auto flex w-full max-w-4xl flex-col gap-12 px-6 py-12 md:gap-16 md:py-16'>
      <span className='sr-only'>Loading frequently asked questions...</span>
      <div aria-hidden='true' className='flex max-w-2xl flex-col gap-5'>
        <Skeleton className='h-10 w-4/5 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
      </div>
      {[0, 1, 2, 3].map((group) => (
        <div key={group} aria-hidden='true' className='flex flex-col gap-4'>
          <Skeleton className='h-6 w-48 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
        </div>
      ))}
      <div aria-hidden='true' className='flex flex-col gap-5'>
        <Skeleton className='h-8 w-60 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-12 w-40 rounded-none motion-reduce:animate-none' />
      </div>
    </section>
  )
}
