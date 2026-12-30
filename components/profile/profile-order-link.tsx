import Link from '@/components/storefront/navigation-link'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { AccountOrder } from '@/types/account'

export function ProfileOrderLink({ order }: { order: AccountOrder }) {
  const paid = order.status === 'paid'
  const paymentOpen = order.status === 'awaiting_payment' || order.status === 'payment_review'

  if (order.checkout_type !== 'signed_in' || (!paid && !paymentOpen)) {
    return null
  }

  const path = paid ? '/track-order' : '/payment-status'
  const label = paymentOpen
    ? 'View payment status'
    : order.acceptance_status === 'declined'
      ? 'View refund status'
      : 'Track order'

  return (
    <Link
      href={ownedOrderHref(path, order.id, 'signed_in')}
      aria-label={label + ' for order ' + order.id}
      className='text-sm underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary'
    >
      {label}
    </Link>
  )
}
