import { Skeleton } from '@/components/ui/skeleton'

export function OverviewLoading() {
  return (
    <div role='status' aria-busy='true' className='flex flex-col gap-5'>
      <span className='sr-only'>Loading store overview</span>
      <div aria-hidden='true' className='flex flex-col gap-5 motion-reduce:[&_*]:animate-none'>
        <div className='grid gap-4 sm:grid-cols-2 2xl:grid-cols-4'>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className='flex items-center gap-4 rounded-xl border border-border p-5'>
              <Skeleton className='size-12 shrink-0 rounded-lg' />
              <div className='flex flex-1 flex-col gap-3'><Skeleton className='h-4 w-28' /><Skeleton className='h-6 w-full' /></div>
            </div>
          ))}
        </div>
        <Skeleton className='h-24 w-full rounded-xl' />
        <div className='grid gap-5 xl:grid-cols-4'>
          <Skeleton className='h-120 rounded-xl xl:col-span-3' /><Skeleton className='h-120 rounded-xl' />
          <Skeleton className='h-112 rounded-xl xl:col-span-3' /><Skeleton className='h-112 rounded-xl' />
        </div>
      </div>
    </div>
  )
}
