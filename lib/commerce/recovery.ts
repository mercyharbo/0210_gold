import type { CheckoutOrder, CheckoutQuote, CheckoutType } from '@/types/commerce'

const storageKey = '0210-checkout-recovery'

export type CheckoutRecovery = {
  checkoutType: CheckoutType
  quoteId?: string
  orderId?: string
  orderKey: string
  paymentKey: string
  lastTerminalAttempt?: string
  cartSignature: string
  detailsHash?: string
}

export function createCheckoutRecovery(
  source: CheckoutOrder | CheckoutQuote,
  cartSignature: string,
): CheckoutRecovery {
  return {
    checkoutType: source.checkout_type,
    ...('status' in source ? { orderId: source.id } : { quoteId: source.id }),
    orderKey: crypto.randomUUID(),
    paymentKey: crypto.randomUUID(),
    cartSignature,
  }
}

export function readCheckoutRecovery(): CheckoutRecovery | null {
  if (typeof window === 'undefined') return null
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(storageKey) || 'null')
    if (!value || typeof value !== 'object') return null
    const record = value as Record<string, unknown>
    if (
      !['guest', 'signed_in'].includes(String(record.checkoutType)) ||
      typeof record.orderKey !== 'string' ||
      typeof record.paymentKey !== 'string' ||
      typeof record.cartSignature !== 'string' ||
      !(typeof record.quoteId === 'string' || typeof record.orderId === 'string')
    )
      return null
    if (record.orderId !== undefined && typeof record.orderId !== 'string') return null
    if (record.quoteId !== undefined && typeof record.quoteId !== 'string') return null
    return record as CheckoutRecovery
  } catch {
    return null
  }
}

export function saveCheckoutRecovery(record: CheckoutRecovery) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(record))
  } catch {
    throw new Error(
      'Enable browser storage before starting payment so an interrupted request can be recovered safely.',
    )
  }
}

export function clearCheckoutRecovery(orderId: string) {
  try {
    if (readCheckoutRecovery()?.orderId === orderId) window.sessionStorage.removeItem(storageKey)
  } catch {
    // Confirmation is still authoritative when browser storage is unavailable.
  }
}

export function clearRejectedQuote(quoteId: string) {
  try {
    const record = readCheckoutRecovery()
    if (record?.quoteId === quoteId && !record.orderId) window.sessionStorage.removeItem(storageKey)
  } catch {
    // Preserve server feedback even if storage becomes unavailable after the request.
  }
}

export function ownedOrderHref(path: string, orderId: string, checkoutType: CheckoutType) {
  return `${path}?${new URLSearchParams({ order_id: orderId, checkout_type: checkoutType })}`
}

export function paymentDestination(checkoutUrl: string) {
  const destination = new URL(checkoutUrl)
  if (
    destination.protocol !== 'https:' ||
    destination.username ||
    destination.password ||
    !['checkout.bachs.io', 'sandbox-checkout.bachs.io'].includes(destination.hostname) ||
    (destination.port !== '' && destination.port !== '443')
  ) {
    throw new Error('The payment destination could not be verified. Contact support.')
  }
  return destination
}
