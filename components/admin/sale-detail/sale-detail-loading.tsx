import { Skeleton } from '@/components/ui/skeleton'

export function SaleDetailLoading() {
  return (
    <section role='status' aria-label='Loading sale details' className='grid gap-5 motion-reduce:[&_*]:animate-none'>
      <Skeleton className='h-10 w-44' />
      <Skeleton className='h-56 w-full' />
      <Skeleton className='h-36 w-full' />
    </section>
  )
}
