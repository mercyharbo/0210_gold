import { Skeleton } from '@/components/ui/skeleton'

type Props = {
  contentOnly?: boolean
  detail?: boolean
}

export function CustomersLoading({ contentOnly = false, detail = false }: Props) {
  const label = detail ? 'Loading customer details' : 'Loading customers'

  return (
    <section role='status' aria-busy='true' aria-label={label} className='@container'>
      <div aria-hidden='true' className='flex flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        {!contentOnly && <Skeleton className='h-10 w-40' />}
        {detail && <Skeleton className='h-32 w-full' />}
        {(detail || !contentOnly) && (
          <div className={detail ? 'grid grid-cols-2 gap-4 @3xl:grid-cols-3' : 'grid grid-cols-2 gap-4 @4xl:grid-cols-4'}>
            <Skeleton className={detail ? 'col-span-2 h-28 @3xl:col-span-1' : 'h-28'} />
            <Skeleton className='h-28' />
            <Skeleton className='h-28' />
            {!detail && <Skeleton className='h-28' />}
          </div>
        )}
        {detail && <Skeleton className='h-7 w-32' />}
        {!detail && !contentOnly && <Skeleton className='h-11 w-full' />}
        <div className='flex flex-col gap-3'>
          {Array.from({ length: detail ? 3 : 6 }, (_, index) => (
            <Skeleton key={index} className='h-16 w-full rounded-md' />
          ))}
        </div>
      </div>
    </section>
  )
}
