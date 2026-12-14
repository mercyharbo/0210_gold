import { Skeleton } from '@/components/ui/skeleton'

export function SettingsLoading() {
  return (
    <div role='status' className='flex max-w-4xl flex-col gap-6 motion-reduce:[&_*]:animate-none'>
      <span className='sr-only'>Loading settings</span>
      <Skeleton aria-hidden='true' className='h-7 w-28' />
      <Skeleton aria-hidden='true' className='h-11 w-full max-w-sm' />
      <Skeleton aria-hidden='true' className='h-44 w-full' />
    </div>
  )
}
