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
}: {
  order: CheckoutOrder
  polling: boolean
  checking: boolean
  onCheck: () => void
}) {
  const status = paymentPresentation(order, polling)
  const knownSession = Boolean(order.payment_attempts.at(-1)?.checkout_id)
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
          {status.kind === 'pending' && !polling && knownSession && (
            <Button type='button' disabled={checking} onClick={onCheck} className='h-12 rounded-none'>
              {checking ? 'Checking payment…' : 'Check payment status'}
            </Button>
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
          {status.kind === 'review' && !polling && knownSession && (
            <Button type='button' variant='outline' disabled={checking} onClick={onCheck}>
              {checking ? 'Checking payment…' : 'Check payment status'}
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
