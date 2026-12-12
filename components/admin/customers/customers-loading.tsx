import { Skeleton } from '@/components/ui/skeleton'

export function CustomersLoading({ contentOnly = false, detail = false }: { contentOnly?: boolean; detail?: boolean }) {
  return (
    <section role='status' aria-busy='true' aria-label={detail ? 'Loading customer details' : 'Loading customers'} className='flex flex-col gap-6'>
      <span className='sr-only'>{detail ? 'Loading customer details' : 'Loading customers'}</span>
      <div aria-hidden='true' className='flex flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        {!contentOnly && <><Skeleton className='h-8 w-44' /><Skeleton className='h-16 w-full' /><Skeleton className='h-10 w-full sm:w-80' /></>}
        <div className={detail ? 'grid gap-5 lg:grid-cols-3' : 'flex flex-col gap-3'}>
          {Array.from({ length: detail ? 3 : 6 }, (_, index) => <Skeleton key={index} className={detail ? 'h-56 w-full rounded-xl' : 'h-16 w-full rounded-md'} />)}
        </div>
        {detail && <Skeleton className='h-80 w-full rounded-xl' />}
      </div>
    </section>
  )
}
