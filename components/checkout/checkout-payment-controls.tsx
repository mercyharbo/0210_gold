import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import type { CheckoutRecovery } from '@/lib/commerce/recovery'
import type { CheckoutOrder } from '@/types/commerce'
import { formatServerMoney } from '@/lib/commerce/money'
import { canCancelCheckout } from '@/lib/commerce/payment-status'
import { CheckoutRecoveryPanel } from './checkout-recovery-panel'

export function CheckoutPaymentControls({
  busy,
  disabled,
  recovery,
  conflict,
  recoverOnly,
  order,
  feedback,
  statusPage,
  total,
  onCancelled,
}: {
  busy: boolean
  disabled: boolean
  recovery: CheckoutRecovery | null
  conflict: boolean
  recoverOnly: boolean
  order?: CheckoutOrder
  feedback?: string
  statusPage: boolean
  total?: string
  onCancelled?: (message: string) => void
}) {
  return (
    <div className='flex flex-col gap-3'>
      <p className='text-xs'>Secure payment by Bachs · Sandbox testing</p>
      {conflict && (
        <p role='status' className='text-sm'>
          Your previous checkout has different details.{' '}
          {order && canCancelCheckout(order)
            ? 'You can cancel the unfinished order below to use your changes.'
            : 'Payment may already be in progress. Check its status before making changes.'}
        </p>
      )}
      <Button type='submit' disabled={busy || disabled} className='h-12 rounded-none'>
        {busy
          ? 'Preparing secure payment…'
          : recoverOnly
            ? 'Recover previous checkout'
            : order
              ? 'Continue payment'
              : total ? `Pay ${formatServerMoney(total)}` : 'Proceed to payment'}
      </Button>
      <ApiFeedback error message={feedback} />
      {!statusPage && recovery?.orderId && (
        <Link
          className='text-sm underline underline-offset-4'
          href={ownedOrderHref('/payment-status', recovery.orderId, recovery.checkoutType)}
        >
          {order?.status === 'paid' ? 'View confirmed order' : 'Review existing payment'}
        </Link>
      )}
      {order && onCancelled && <CheckoutRecoveryPanel order={order} onCancelled={onCancelled} />}
    </div>
  )
}
