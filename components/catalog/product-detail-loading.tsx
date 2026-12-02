import { Skeleton } from '@/components/ui/skeleton'

export function ProductDetailLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading product' className='mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-5 py-8 sm:px-8 lg:gap-10 lg:px-12 lg:py-12'>
      <span className='sr-only'>Loading product details...</span>
      <Skeleton aria-hidden='true' className='h-4 w-56 rounded-none motion-reduce:animate-none' />
      <div aria-hidden='true' className='grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-16'>
        <div className='flex min-w-0 flex-col gap-4'>
          <Skeleton className='aspect-4/5 w-full rounded-none motion-reduce:animate-none' />
          <div className='grid grid-cols-4 gap-3'>
            {[0, 1, 2, 3].map((image) => <Skeleton key={image} className='aspect-square rounded-none motion-reduce:animate-none' />)}
          </div>
        </div>
        <div className='flex flex-col gap-6'>
          <Skeleton className='h-10 w-4/5 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-7 w-40 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-24 w-full rounded-none motion-reduce:animate-none' />
          {[0, 1].map((option) => (
            <div key={option} className='flex flex-col gap-3'>
              <Skeleton className='h-4 w-24 rounded-none motion-reduce:animate-none' />
              <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
            </div>
          ))}
          <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-32 w-full rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}
