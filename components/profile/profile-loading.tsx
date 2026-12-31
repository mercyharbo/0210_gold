import { Skeleton } from '@/components/ui/skeleton'

export function PreferencesLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading shopping preferences' className='flex max-w-3xl flex-col gap-6'>
      <span className='sr-only'>Loading shopping preferences...</span>
      <div aria-hidden='true' className='flex flex-col gap-2'>
        <Skeleton className='h-7 w-60 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-4/5 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid gap-3 sm:grid-cols-2'>
        {[0, 1, 2, 3].map((category) => <Skeleton key={category} className='h-20 rounded-none motion-reduce:animate-none' />)}
      </div>
      <Skeleton aria-hidden='true' className='h-11 w-40 rounded-none motion-reduce:animate-none' />
    </section>
  )
}

export function ProfileLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading your account' className='mx-auto flex w-full max-w-7xl flex-col gap-10 px-5 py-10 sm:px-6 sm:py-12'>
      <span className='sr-only'>Loading your account...</span>
      <div aria-hidden='true' className='flex flex-col gap-3'>
        <Skeleton className='h-10 w-56 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-40 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid min-w-0 gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12'>
        <div className='scrollbar-hide flex min-w-0 gap-3 overflow-hidden lg:flex-col'>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((tab) => <Skeleton key={tab} className='h-11 w-40 shrink-0 rounded-none motion-reduce:animate-none lg:w-full' />)}
        </div>
        <div className='flex flex-col gap-6'>
          <Skeleton className='h-7 w-60 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-4 w-3/4 rounded-none motion-reduce:animate-none' />
          <div className='grid gap-6 sm:grid-cols-2'>
            {[0, 1, 2, 3].map((field) => (
              <div key={field} className={`flex flex-col gap-3 ${field > 1 ? 'sm:col-span-2' : ''}`}>
                <Skeleton className='h-4 w-24 rounded-none motion-reduce:animate-none' />
                <Skeleton className='h-12 w-full rounded-none motion-reduce:animate-none' />
              </div>
            ))}
          </div>
          <Skeleton className='h-12 w-40 rounded-none motion-reduce:animate-none' />
          <Skeleton className='h-4 w-48 rounded-none motion-reduce:animate-none' />
        </div>
      </div>
    </section>
  )
}

export function WishlistLoading() {
  return (
    <section role='status' aria-busy='true' aria-label='Loading your wishlist' className='flex flex-col gap-6'>
      <span className='sr-only'>Loading your wishlist...</span>
      <div aria-hidden='true' className='flex flex-col gap-2'>
        <Skeleton className='h-7 w-48 rounded-none motion-reduce:animate-none' />
        <Skeleton className='h-4 w-64 rounded-none motion-reduce:animate-none' />
      </div>
      <div aria-hidden='true' className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3'>
        {[0, 1, 2].map((item) => (
          <div key={item} className='flex flex-col gap-4'>
            <Skeleton className='aspect-7/10 w-full rounded-none motion-reduce:animate-none' />
            <Skeleton className='h-5 w-4/5 rounded-none motion-reduce:animate-none' />
            <Skeleton className='h-4 w-1/2 rounded-none motion-reduce:animate-none' />
          </div>
        ))}
      </div>
    </section>
  )
}
