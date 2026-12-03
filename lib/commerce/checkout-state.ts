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
