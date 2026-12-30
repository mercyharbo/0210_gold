import Link from 'next/link'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { destination, type StaffNotification } from '@/lib/admin/notifications'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'

type Props = {
  items: StaffNotification[]
  busy: boolean
  onRead: (id: string) => void
}

export function InboxList({ items, busy, onRead }: Props) {
  const access = useAdminAccess()

  return (
    <ol aria-label='Staff notifications' aria-busy={busy} className='divide-y rounded-xl border'>
      {items.map(item => {
        const link = destination(item, access.error ? undefined : access.data?.data)

        return (
          <li key={item.id} className='flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5'>
            <div className='flex min-w-0 flex-col gap-2'>
              <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                {item.is_read ? 'Read' : <span className='font-semibold text-primary'>Unread</span>}
                <time dateTime={item.created_at}>{adminOrderDate(item.created_at)} WAT</time>
              </div>
              <p className='text-sm font-medium wrap-anywhere'>{item.message}</p>
              {link && (
                <Link href={link.href} className='w-fit rounded-sm text-sm text-primary underline underline-offset-4 focus-visible:outline-2'>
                  {link.label}
                </Link>
              )}
            </div>
            {!item.is_read && (
              <Button
                variant='outline'
                className='h-10'
                aria-label={`Mark as read: ${item.message}`}
                disabled={busy}
                onClick={() => onRead(item.id)}
              >
                <Check aria-hidden='true' /> Mark as read
              </Button>
            )}
          </li>
        )
      })}
    </ol>
  )
}
