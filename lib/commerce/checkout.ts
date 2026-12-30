import type { CheckoutDetails } from '@/lib/validations/checkout-details'
import type { CartItem } from '@/types/cart'
import type { CheckoutQuoteBody, CheckoutType } from '@/types/commerce'
import { cartLines } from './cart'

export function checkoutDraft(
  items: CartItem[],
  details: CheckoutDetails | undefined,
  checkoutType: CheckoutType,
) {
  try {
    return {
      cartSignature: JSON.stringify(cartLines(items)),
      body: details && items.length ? checkoutQuoteBody(items, details, checkoutType) : undefined,
      error: undefined,
    }
  } catch (failure) {
    return {
      cartSignature: '',
      body: undefined,
      error: failure instanceof Error ? failure.message : 'Re-select your bag items.',
    }
  }
}

export function checkoutQuoteBody(
  items: CartItem[],
  values: Partial<CheckoutDetails>,
  checkoutType: CheckoutType,
): CheckoutQuoteBody {
  return {
    items: cartLines(items),
    checkout_type: checkoutType,
    ...(checkoutType === 'guest' ? { email: values.email || '' } : {}),
    shipping: {
      name: values.recipient_name || '',
      phone: values.phone || '',
      address: values.address_line_1 || '',
      country: 'Nigeria',
      state: values.state || '',
      local_area: values.local_area || '',
      locality: values.locality || null,
    },
  }
}

export const checkoutFieldNames: Record<string, keyof CheckoutDetails> = {
  shipping: 'local_area',
  'shipping.name': 'recipient_name',
  'shipping.phone': 'phone',
  'shipping.address': 'address_line_1',
  'shipping.state': 'state',
  'shipping.local_area': 'local_area',
  'shipping.locality': 'locality',
  email: 'email',
}
