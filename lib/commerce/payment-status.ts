import type { CheckoutOrder } from '@/types/commerce'

export function canCancelCheckout(order: CheckoutOrder) {
  return (
    order.status === 'awaiting_payment' &&
    order.payment_attempts.every(
      (attempt) => attempt.status === 'failed' && !attempt.checkout_id && !attempt.checkout_url,
    )
  )
}

export function paymentPresentation(order: CheckoutOrder, polling: boolean) {
  if (order.status === 'paid')
    return {
      kind: 'paid',
      tone: 'success',
      title: 'Payment confirmed',
      message: 'Thank you—your payment was successful.',
    } as const
  if (order.status === 'payment_review')
    return {
      kind: 'review',
      tone: 'warning',
      title: 'Your payment needs a closer look',
      message: 'Please contact us with your order reference. Please don’t pay again.',
    } as const
  if (order.status === 'cancelled')
    return {
      kind: 'cancelled',
      tone: 'destructive',
      title: 'Order cancelled',
      message:
        'This order was cancelled. If you were debited, please contact us with your order reference before paying again.',
    } as const
  if (order.status === 'expired')
    return {
      kind: 'expired',
      tone: 'destructive',
      title: 'Payment window closed',
      message:
        'The payment window for this order has closed. If you were debited, please contact us before paying again.',
    } as const
  if (order.payment_attempts.length && canCancelCheckout(order))
    return {
      kind: 'failed',
      tone: 'destructive',
      title: 'Payment could not be started',
      message: 'Please contact us if you need help. If you were debited, please don’t pay again.',
    } as const
  return {
    kind: 'pending',
    tone: 'warning',
    title: polling ? 'We’re confirming your payment' : 'Still confirming your payment',
    message: polling
      ? 'Please don’t pay again. We’ll update this page when your payment is confirmed.'
      : 'Your payment is taking longer to confirm. If you were debited, please don’t pay again.',
  } as const
}

export function confirmationOrder(cached?: CheckoutOrder, checked?: CheckoutOrder) {
  if (
    checked?.status === 'paid' &&
    (!cached || (cached.id === checked.id && cached.status === 'awaiting_payment'))
  )
    return checked
  return cached || checked
}
