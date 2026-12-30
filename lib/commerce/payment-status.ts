import { z } from 'zod'
import type { CheckoutOrder, CheckoutType } from '@/types/commerce'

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
      message: 'Thank you. Your payment was successful.',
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
  if (!order.payment_attempts.length)
    return {
      kind: 'unstarted',
      tone: 'warning',
      title: 'Payment not started',
      message: 'No payment attempt is recorded for this order. If you were debited, contact support before trying again.',
    } as const
  if (canCancelCheckout(order))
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

export function paymentLink(orderId: unknown, mode: unknown) {
  const parsed = z.uuid().safeParse(orderId)
  const validMode = mode === undefined || mode === 'guest' || mode === 'signed_in'
  const checkoutType: CheckoutType = mode === 'guest' ? 'guest' : 'signed_in'
  return { orderId: validMode && parsed.success ? parsed.data.toLowerCase() : null, checkoutType }
}

export function matchesPayment(order: CheckoutOrder | undefined, orderId: string | null, checkoutType: CheckoutType) {
  return Boolean(order && order.id === orderId && order.checkout_type === checkoutType)
}

export function confirmationOrder(cached?: CheckoutOrder, checked?: CheckoutOrder) {
  if (!cached) return checked
  if (!matchesPayment(checked, cached.id, cached.checkout_type)) return cached
  // A delayed pending read must not undo a verified result. Later review decisions still take priority.
  return cached.status === 'awaiting_payment' && checked?.status !== 'awaiting_payment' ? checked : cached
}

export function mergeVerification(cached: CheckoutOrder | undefined, verified: CheckoutOrder, previous?: CheckoutOrder) {
  if (!cached) return verified
  if (!matchesPayment(verified, cached.id, cached.checkout_type)) return cached
  if (cached === previous && verified.status !== 'awaiting_payment') return verified
  if (cached.status === 'awaiting_payment') return verified
  return cached
}
