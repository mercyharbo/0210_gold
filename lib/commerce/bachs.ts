import type { BachsBrowser, BachsEvent } from '@/types/bachs'
import { paymentDestination } from './recovery'

const initialized = new WeakSet<BachsBrowser>()

export async function openBachsCheckout(
  sdk: BachsBrowser,
  checkoutUrl: string,
  onEvent: (event: BachsEvent) => void,
) {
  const destination = paymentDestination(checkoutUrl)
  if (!sdk || typeof sdk.Initialize !== 'function' || typeof sdk.Checkout?.open !== 'function') {
    throw new Error('The payment form could not load. You can use the secure hosted checkout instead.')
  }
  if (!initialized.has(sdk)) {
    sdk.Initialize({ baseUrl: destination.origin })
    initialized.add(sdk)
  }
  return sdk.Checkout.open({ checkoutUrl: destination.href, onEvent, options: { autoCloseOnComplete: true } })
}
