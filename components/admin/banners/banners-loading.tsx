import { Skeleton } from '@/components/ui/skeleton'

export function BannersLoading() {
  return (
    <section aria-busy='true' aria-label='Loading banners' className='flex flex-col gap-6'>
      <span role='status' className='sr-only'>Loading banners</span>
      <div aria-hidden='true' className='flex flex-col gap-6 [&_[data-slot=skeleton]]:motion-reduce:animate-none'>
        <div className='flex flex-wrap justify-between gap-4'>
          <Skeleton className='h-12 w-64' />
          <Skeleton className='h-10 w-52' />
        </div>
        <Skeleton className='h-10 w-full sm:w-96' />
        <div className='grid gap-5 md:grid-cols-2 xl:grid-cols-3'>
          {[0, 1, 2].map((item) => (
            <div key={item} className='flex flex-col gap-4 overflow-hidden rounded-lg border border-border pb-5'>
              <Skeleton className='aspect-video w-full rounded-none' />
              <div className='flex flex-col gap-4 px-5'>
                <Skeleton className='h-6 w-3/4' />
                <Skeleton className='h-14 w-full' />
                <Skeleton className='h-10 w-full' />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function BannerEditorLoading() {
  return (
    <section aria-busy='true' aria-label='Loading banner editor' className='flex flex-col gap-6'>
      <span role='status' className='sr-only'>Loading banner editor</span>
      <div aria-hidden='true' className='flex flex-col gap-6 [&_[data-slot=skeleton]]:motion-reduce:animate-none'>
        <div className='flex flex-wrap justify-between gap-4'><Skeleton className='h-12 w-64' /><Skeleton className='h-11 w-52' /></div>
        <div className='grid items-start gap-6 lg:grid-cols-3'>
          <div className='flex flex-col gap-6 lg:col-span-2'>
            <Skeleton className='h-80 w-full' />
            <Skeleton className='h-60 w-full' />
          </div>
          <div className='flex flex-col gap-6'><Skeleton className='aspect-video w-full' /><Skeleton className='h-56 w-full' /></div>
        </div>
      </div>
    </section>
  )
}
