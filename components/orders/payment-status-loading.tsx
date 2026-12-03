import { Skeleton } from '@/components/ui/skeleton'

export function PaymentStatusLoading() {
  return (
    <section
      role='status'
      aria-busy='true'
      aria-label='Loading payment status'
      className='mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-12 md:py-16'
    >
      <span className='sr-only'>Loading payment status…</span>
      <div aria-hidden='true' className='flex flex-col gap-8'>
        <Skeleton className='h-10 w-60 rounded-none motion-reduce:animate-none' />
        <div className='flex flex-col gap-6 border border-border p-6 sm:p-8'>
          <Skeleton className='size-10 rounded-full motion-reduce:animate-none' />
          <Skeleton className='h-8 w-3/4 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-16 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-12 w-48 rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}
