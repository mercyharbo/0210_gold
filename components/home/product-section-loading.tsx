import { Skeleton } from '@/components/ui/skeleton'

export function HomeProductGridLoading() {
  return (
    <div aria-hidden='true' className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4'>
      {[0, 1, 2, 3].map((product) => (
        <div key={product} className='flex min-w-0 flex-col gap-4'>
          <Skeleton className='aspect-7/10 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-5 w-4/5 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-4 w-1/2 rounded-none motion-reduce:animate-none' />
        </div>
      ))}
    </div>
  )
}

export function HomeProductSectionLoading() {
  return (
    <div aria-hidden='true' className='flex flex-col gap-8 px-6 py-8 md:gap-12 md:py-12'>
      <Skeleton className='h-10 w-60 rounded-none motion-reduce:animate-none' />
      <HomeProductGridLoading />
    </div>
  )
}
