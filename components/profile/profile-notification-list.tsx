import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { formatOrderTimestamp } from '@/lib/commerce/account-orders'
import { notificationOrderId, type NotificationItem } from '@/lib/validations/notifications'
import { ProfileOrderDetailsSheet } from './profile-order-details-sheet'

const labels = new Map([
  ['order', 'Order'],
  ['payment', 'Payment'],
  ['fulfilment', 'Delivery'],
  ['refund', 'Refund'],
  ['review', 'Product review'],
])

type Props = {
  items: NotificationItem[]
  busy: boolean
  onRead: (id: string) => void
  onReviews: () => void
}

export function ProfileNotificationList({ items, busy, onRead, onReviews }: Props) {
  const [orderId, setOrderId] = useState<string | null>(null)

  return (
    <>
      <ul className='divide-y divide-gray-200 border-y border-gray-200'>
        {items.map((item) => {
          const order = notificationOrderId(item)

          return (
            <li key={item.id} className='flex min-w-0 flex-col gap-3 py-5'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <h3 className='flex items-center gap-3 text-sm font-medium'>
                  {labels.get(item.kind) ?? 'Account update'}
                  <span className={item.is_read ? 'text-xs text-gray-600' : 'text-xs font-semibold text-primary'}>
                    {item.is_read ? 'Read' : 'Unread'}
                  </span>
                </h3>
                <time dateTime={item.created_at} className='text-xs text-gray-600'>
                  {formatOrderTimestamp(item.created_at)}
                </time>
              </div>
              <p className='wrap-anywhere text-sm leading-6'>{item.message}</p>
              <div className='flex flex-wrap items-center gap-3'>
                {order && (
                  <Button type='button' variant='outline' onClick={() => setOrderId(order)}>
                    View order
                  </Button>
                )}
                {item.kind === 'review' && (
                  <Button type='button' variant='outline' onClick={onReviews}>
                    My reviews
                  </Button>
                )}
                {!item.is_read && (
                  <Button type='button' variant='link' disabled={busy} onClick={() => onRead(item.id)}>
                    Mark as read
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <ProfileOrderDetailsSheet
        orderId={orderId}
        onOpenChange={(open) => {
          if (!open) {
            setOrderId(null)
          }
        }}
      />
    </>
  )
}
