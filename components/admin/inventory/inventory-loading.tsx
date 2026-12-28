import { Skeleton } from '@/components/ui/skeleton'

export function InventoryLoading({ contentOnly = false }: { contentOnly?: boolean }) {
  return (
    <section role='status' aria-label='Loading inventory' aria-busy='true' className='@container'>
      <div aria-hidden='true' className='flex flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        {!contentOnly && (
          <>
            <Skeleton className='h-10 w-36' />
            <div className='grid grid-cols-2 gap-3 @2xl:grid-cols-3 @6xl:grid-cols-6'>
              {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className='h-28' />)}
            </div>
            <Skeleton className='h-10 w-full' />
          </>
        )}
        <div className='flex flex-col gap-3'>
          {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className='h-24 w-full' />)}
        </div>
      </div>
    </section>
  )
}
