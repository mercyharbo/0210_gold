import { Skeleton } from '@/components/ui/skeleton'

export function InboxLoading({ rowsOnly = false }: { rowsOnly?: boolean }) {
  return (
    <div role='status' aria-busy='true' className='grid gap-4 motion-reduce:[&_*]:animate-none'>
      <span className='sr-only'>Loading notifications</span>
      {!rowsOnly && <Skeleton className='h-12 w-48' />}
      {[1, 2, 3, 4].map(row => <Skeleton key={row} className='h-24 w-full' />)}
    </div>
  )
}
