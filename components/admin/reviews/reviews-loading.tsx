import { Skeleton } from '@/components/ui/skeleton'

export function ReviewsLoading({ contentOnly = false }: { contentOnly?: boolean }) {
  return (
    <section role='status' aria-busy='true' aria-label='Loading reviews' className='flex flex-col gap-6'>
      <span className='sr-only'>Loading reviews</span>
      <div aria-hidden='true' className='flex min-w-0 flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        {!contentOnly && <><Skeleton className='h-8 w-40' /><Skeleton className='h-16 w-full' /><Skeleton className='h-10 w-72' /></>}
        <div className='flex flex-col gap-4 rounded-xl border border-border p-5'>
          {Array.from({ length: 6 }, (_, row) => <div key={row} className='grid grid-cols-3 items-center gap-5 md:grid-cols-5'>
            <Skeleton className='h-16 w-full' /><Skeleton className='h-10 w-full' />
            <Skeleton className='h-12 w-full' /><Skeleton className='hidden h-8 w-full md:block' /><Skeleton className='hidden h-6 w-full md:block' />
          </div>)}
        </div>
      </div>
    </section>
  )
}
