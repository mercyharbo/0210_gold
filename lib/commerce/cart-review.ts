import type { CartItem } from '@/types/cart'
import type { CartQuote, PricedCartLine } from '@/types/commerce'
import { matchingLine } from './cart'

// Comparison only. Never use the saved amount to price a line or prepare a request.
export function unitPriceKey(value: unknown) {
  if (typeof value !== 'string' || !/^\d{1,16}(?:\.\d{1,2})?$/.test(value)) return undefined
  const [whole, fraction = ''] = value.split('.')
  const cents = (whole + fraction.padEnd(2, '0')).replace(/^0+/, '')
  return cents || undefined
}

export function priceChanged(item: CartItem, line?: PricedCartLine) {
  const prior = unitPriceKey(item.reviewedUnitPrice)
  return Boolean(prior && line && prior !== unitPriceKey(line.unit_price))
}

export function reviewPrices(items: CartItem[], lines: PricedCartLine[], accept: boolean) {
  return items.map(item => {
    if (!accept && item.reviewedUnitPrice) return item
    const line = lines.find(row => matchingLine(item, row) && item.quantity === row.quantity)
    return line && unitPriceKey(line.unit_price) ? { ...item, reviewedUnitPrice: line.unit_price } : item
  })
}

export function quoteMatches(items: CartItem[], quote?: Pick<CartQuote, 'currency' | 'items' | 'subtotal'>) {
  if (!quote || quote.currency !== 'NGN' || !unitPriceKey(quote.subtotal) ||
    !Array.isArray(quote.items) || quote.items.length !== items.length || !items.length) return false

  const remaining = [...quote.items]
  for (const item of items) {
    const index = remaining.findIndex(line => line && matchingLine(item, line))
    if (index < 0) return false
    const [line] = remaining.splice(index, 1)
    if (line.quantity !== item.quantity || !unitPriceKey(line.unit_price) || !unitPriceKey(line.line_total) ||
      typeof line.name !== 'string' || typeof line.slug !== 'string' ||
      (item.selectedGoldOptionId && !line.weight_grams)) return false
  }
  return true
}

export function rowMessage(fields: Record<string, string[]> | undefined, index: number) {
  const prefix = 'items.' + index
  return Object.entries(fields ?? {})
    .filter(([key]) => key === prefix || key.startsWith(prefix + '.'))
    .flatMap(([, messages]) => messages)
    .join(' ')
}
