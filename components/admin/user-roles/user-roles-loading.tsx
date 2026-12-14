import { Skeleton } from '@/components/ui/skeleton'

export function UserRolesLoading({ table = false }: { table?: boolean }) {
  return (
    <div role='status' aria-busy='true' className='flex flex-col gap-3'>
      <span className='sr-only'>Loading users</span>
      {!table && <Skeleton aria-hidden='true' className='h-7 w-32 motion-reduce:animate-none' />}
      {[0, 1, 2, 3].map((key) => (
        <Skeleton key={key} aria-hidden='true' className='h-14 w-full motion-reduce:animate-none' />
      ))}
    </div>
  )
}
