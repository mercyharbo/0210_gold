import type { AccountAddress } from '@/lib/validations/account-address'
import type { CheckoutDetails } from '@/lib/validations/checkout-details'

export const checkoutAddressFields = [
  'recipient_name', 'phone', 'address_line_1', 'state', 'local_area', 'locality',
] as const satisfies readonly (keyof CheckoutDetails)[]

export function checkoutAddressValues(address: AccountAddress) {
  const addressText = [
    address.address_line_1,
    address.address_line_2,
    address.postal_code ? `Postal code: ${address.postal_code}` : null,
    address.delivery_notes ? `Delivery instructions: ${address.delivery_notes}` : null,
  ].filter((part): part is string => Boolean(part))
    .map((part) => part.replace(/\s+/g, ' ').trim()).join('; ')

  return {
    recipient_name: address.recipient_name,
    phone: address.phone,
    address_line_1: addressText,
    state: address.state,
    local_area: address.local_area,
    locality: address.locality ?? '',
  } satisfies Pick<CheckoutDetails, (typeof checkoutAddressFields)[number]>
}

export function matchesCheckoutAddress(values: Partial<CheckoutDetails>, address: AccountAddress) {
  const saved = checkoutAddressValues(address)
  return checkoutAddressFields.every((field) => values[field] === saved[field])
}
