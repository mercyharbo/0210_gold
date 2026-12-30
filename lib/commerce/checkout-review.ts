import { z } from 'zod'
import { accountOrderSchema } from '@/lib/validations/account-order'
import { priceChanged, quoteMatches, unitPriceKey } from './cart-review'
import { matchingLine } from './cart'
import type { CartItem } from '@/types/cart'
import type { CheckoutQuote, CheckoutQuoteBody } from '@/types/commerce'

const checkoutQuoteSchema = accountOrderSchema.pick({
  checkout_type: true,
  shipping: true,
  items: true,
  subtotal: true,
  delivery: true,
  total: true,
  currency: true,
}).extend({
  id: z.uuid(),
  expires_at: z.iso.datetime({ offset: true }),
})

export function validCheckoutQuote(
  quote: CheckoutQuote | undefined,
  body: CheckoutQuoteBody,
  items: CartItem[],
): quote is CheckoutQuote {
  if (!quote || !checkoutQuoteSchema.safeParse(quote).success) return false
  if (quote.checkout_type !== body.checkout_type || Date.parse(quote.expires_at) <= Date.now()) return false
  if (!unitPriceKey(quote.total) || !quoteMatches(items, quote)) return false

  const shipping = body.shipping
  const fields = ['name', 'phone', 'address', 'country', 'state', 'local_area', 'locality'] as const
  return fields.every(key => (quote.shipping[key] ?? '') === (shipping[key]?.trim() ?? ''))
}

export function changedSelections(items: CartItem[], quote?: CheckoutQuote) {
  if (!quote) return []
  return items.flatMap(item => {
    const line = quote.items.find(row => matchingLine(item, row))
    return line && priceChanged(item, line) ? [{ item, line }] : []
  })
}
