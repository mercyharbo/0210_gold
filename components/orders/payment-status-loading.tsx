import { Skeleton } from '@/components/ui/skeleton'

export function PaymentStatusLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading payment status' className='mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <span className='sr-only'>Loading payment status...</span>
      <div aria-hidden='true' className='flex flex-col gap-4'>
        <Skeleton className='h-10 w-60 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-12 w-full max-w-xl rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-10 md:grid-cols-3 md:gap-12'>
        <div className='flex flex-col gap-6 border-y border-gray-200 py-8 md:col-span-2'>
          <Skeleton className='size-8 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-8 w-3/4 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-20 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-20 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-12 w-48 rounded-none motion-reduce:animate-none' />
        </div>
        <Skeleton className='h-72 w-full rounded-none motion-reduce:animate-none' />
      </div>
      <Skeleton aria-hidden='true' className='h-12 w-48 rounded-none motion-reduce:animate-none' />
    </section>
  )
}
