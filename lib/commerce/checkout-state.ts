import type { ApiError } from '@/lib/api/client'
import type { CheckoutOrder, CheckoutQuote, CheckoutType } from '@/types/commerce'
import type { CheckoutRecovery } from './recovery'

export function checkoutIdentity(hasProfile: boolean, error: ApiError | undefined, loading: boolean) {
  if (loading) return { ready: false, checkoutType: 'guest' as CheckoutType }
  if (error) {
    const guest = !hasProfile && error.status === 401 && error.code === 'UNAUTHENTICATED'
    return { ready: guest, checkoutType: 'guest' as CheckoutType }
  }
  return { ready: hasProfile, checkoutType: 'signed_in' as CheckoutType }
}

export async function checkoutDetailsHash(input: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function recoveryConflict(
  record: CheckoutRecovery | null,
  cartSignature: string,
  detailsHash: string,
) {
  return Boolean(
    record &&
    (record.cartSignature !== cartSignature || !record.detailsHash || record.detailsHash !== detailsHash),
  )
}

export function reviewedQuote(
  quote: CheckoutQuote | undefined,
  quotedInput: string,
  currentInput: string,
  expiredId: string,
) {
  return quotedInput === currentInput && quote?.id !== expiredId ? quote : undefined
}

export function latestPayment(order?: CheckoutOrder) {
  return order?.payment_attempts.at(-1)
}

export function paymentState(
  recovery: CheckoutRecovery | null,
  order: CheckoutOrder | undefined,
  conflict: boolean,
  disabled: boolean,
  statusPage: boolean,
) {
  // An uncertain order request can be replayed with the original key, but cannot open payment.
  const recoverOnly = Boolean(!statusPage && recovery && !recovery.orderId)
  const resuming = Boolean(order && recovery?.orderId === order.id && !conflict)
  const awaitingRead = !statusPage && recovery?.orderId && (
    !order || order.id !== recovery.orderId || order.checkout_type !== recovery.checkoutType
  )
  const blocked = Boolean(
    awaitingRead || (order && order.status !== 'awaiting_payment') ||
    (conflict && recovery?.orderId) || (disabled && !recoverOnly && !resuming),
  )
  return { recoverOnly, blocked }
}

export function rejectedCheckout(code: string) {
  return [
    'QUOTE_EXPIRED', 'QUOTE_CHANGED', 'QUOTE_NOT_FOUND', 'PRODUCT_UNAVAILABLE',
    'SUPPLIER_UNAVAILABLE', 'INSUFFICIENT_STOCK', 'PRICE_UNAVAILABLE', 'INVALID_OPTION',
    'INVALID_WEIGHT', 'INVALID_GOLD_OPTION', 'INVALID_VARIANT', 'VARIANT_REQUIRED', 'GOLD_OPTION_REQUIRED',
  ].includes(code)
}
