import Link from 'next/link'
import { Bell } from 'lucide-react'
import { useAdminNotifications } from '@/hooks/use-admin-endpoint'

export function InboxBell() {
  const unread = useAdminNotifications(1, true, 1)
  const count = unread.error ? undefined : unread.data?.data?.total

  return (
    <Link
      href='/admin/notifications'
      aria-label={count === undefined ? 'Notifications' : `Notifications, ${count} unread`}
      className='relative grid size-10 place-items-center rounded-full hover:bg-muted focus-visible:outline-2'
    >
      <Bell aria-hidden='true' className='size-5' />
      {!!count && (
        <span className='absolute -top-1 -right-1 min-w-5 rounded-full bg-primary px-1 text-center text-xs leading-5 text-primary-foreground'>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
