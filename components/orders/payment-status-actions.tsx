import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import { paymentPresentation } from '@/lib/commerce/payment-status'
import type { CheckoutOrder } from '@/types/commerce'

export function PaymentStatusActions({
  order,
  polling,
  checking,
  onCheck,
  coolingDown = false,
}: {
  order: CheckoutOrder
  polling: boolean
  checking: boolean
  onCheck: () => void
  coolingDown?: boolean
}) {
  const status = paymentPresentation(order, polling)
  const knownSession = Boolean(order.payment_attempts.at(-1)?.checkout_id)
  const canRefresh = status.kind === 'review' || status.kind === 'unstarted' ||
    (status.kind === 'pending' && !polling)
  const details = ownedOrderHref('/order-success', order.id, order.checkout_type)

  return (
    <div className='flex flex-col items-start gap-4'>
      {status.kind === 'paid' ? (
        <>
          <Button asChild className='h-12 rounded-none'>
            <Link href={details}>View order details</Link>
          </Button>
          <Link href='/shop' className='text-sm underline underline-offset-4'>
            Continue shopping
          </Link>
        </>
      ) : (
        <>
          {canRefresh && (
            <Button
              type='button'
              variant={status.kind === 'review' ? 'outline' : 'default'}
              disabled={checking || coolingDown}
              onClick={onCheck}
              className='h-12 rounded-none'
            >
              {checking ? 'Checking payment…' : knownSession ? 'Check payment status' : 'Refresh order status'}
            </Button>
          )}
          {canRefresh && coolingDown && !checking && (
            <p role='status' className='text-sm'>Please wait a few seconds before checking again.</p>
          )}
          {(status.kind !== 'pending' || !polling) && (
            <Button
              asChild
              variant={status.kind === 'review' ? 'default' : 'outline'}
              className='h-12 rounded-none'
            >
              <Link href='/contact'>Contact payment support</Link>
            </Button>
          )}
          <Link href={details} className='text-sm underline underline-offset-4'>
            View order details
          </Link>
        </>
      )}
    </div>
  )
}
