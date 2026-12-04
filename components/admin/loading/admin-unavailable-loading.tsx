import { Skeleton } from '@/components/ui/skeleton'

export function AdminUnavailableLoading({ title }: { title: string }) {
  return (
    <section role='status' aria-busy='true' aria-label={`Loading ${title.toLowerCase()}`} className='flex flex-col gap-6'>
      <span className='sr-only'>Loading {title.toLowerCase()}</span>
      <div aria-hidden='true' className='flex flex-col gap-6 motion-reduce:[&_*]:animate-none'>
        <Skeleton className='h-8 w-44' />
        <div className='flex flex-col gap-4 rounded-xl border border-border p-6'>
          <Skeleton className='h-5 w-40' /><Skeleton className='h-4 w-full max-w-xl' />
        </div>
      </div>
    </section>
  )
}
