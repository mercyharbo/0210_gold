import { Skeleton } from '@/components/ui/skeleton'

import { HomeProductSectionLoading } from './product-section-loading'

export function HomeCollectionsLoading() {
  return (
    <div aria-hidden='true' className='grid md:grid-cols-2'>
      {[0, 1].map((collection) => <Skeleton key={collection} className='min-h-svh w-full rounded-none motion-reduce:animate-none' />)}
    </div>
  )
}

export function HomeLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading the storefront'>
      <span className='sr-only'>Loading the storefront...</span>
      {/* Match the explicitly preserved hero viewport heights without editing the hero. */}
      <div aria-hidden='true' className='flex h-[110svh] flex-col justify-end gap-4 bg-gray-100 px-6 py-16 md:h-[120svh]'>
        <Skeleton className='h-16 w-11/12 rounded-none bg-gray-200 motion-reduce:animate-none md:h-40' />
        <Skeleton className='h-14 w-full max-w-lg rounded-none bg-gray-200 motion-reduce:animate-none' />
        <Skeleton className='h-11 w-28 rounded-none bg-gray-200 motion-reduce:animate-none' />
      </div>
      <HomeProductSectionLoading />
      <HomeCollectionsLoading />
      <HomeProductSectionLoading />
      <HomeCollectionsLoading />
      <HomeProductSectionLoading />
      <div aria-hidden='true' className='flex h-[120svh] flex-col justify-end gap-4 bg-gray-100 px-6 py-16'>
        <Skeleton className='h-16 w-11/12 rounded-none motion-reduce:animate-none md:h-40' />
        <Skeleton className='h-14 w-full max-w-lg rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-11 w-32 rounded-none motion-reduce:animate-none' />
      </div>
    </section>
  )
}
