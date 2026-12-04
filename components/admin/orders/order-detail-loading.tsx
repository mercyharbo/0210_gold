import { Skeleton } from '@/components/ui/skeleton'

export function OrderDetailLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading order details' className='flex min-w-0 flex-col gap-8'>
      <span className='sr-only'>Loading order details</span>
      <div aria-hidden='true' className='flex min-w-0 flex-col gap-8 motion-reduce:[&_*]:animate-none'>
        <div className='flex flex-col gap-4'><Skeleton className='h-4 w-32' /><Skeleton className='h-8 w-full max-w-xl' /><Skeleton className='h-4 w-60' /></div>
        <div className='grid items-start gap-8 lg:grid-cols-3'>
          <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
            <Skeleton className='h-28 w-full rounded-lg' />
            <Skeleton className='h-10 w-44' />
            <Skeleton className='h-64 w-full rounded-lg' />
            <Skeleton className='h-48 w-full rounded-lg' />
          </div>
          <div className='flex flex-col gap-6 rounded-lg border border-border p-6'>
            <Skeleton className='h-5 w-28' /><Skeleton className='h-12 w-full' />
            <Skeleton className='h-5 w-36' /><Skeleton className='h-28 w-full' />
            <Skeleton className='h-5 w-40' /><Skeleton className='h-20 w-full' />
          </div>
        </div>
      </div>
    </section>
  )
}
