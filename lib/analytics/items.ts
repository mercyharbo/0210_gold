import type { CatalogProduct } from '@/types/catalog'
import type { AnalyticsItem } from '@/types/analytics'
import type { PricedCartLine } from '@/types/commerce'
import type { CartItem } from '@/stores/hooks/use-cart'

function numericPrice(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return undefined
  }

  const amount = Number(value)

  return Number.isFinite(amount) && amount > 0 ? amount : undefined
}

export function catalogAnalyticsItem(product: CatalogProduct): AnalyticsItem {
  return {
    item_id: product.id,
    item_name: product.name,
    item_brand: '0210 Gold',
    item_category: product.category.name,
    price: product.display_price.available ? numericPrice(product.display_price.amount) : undefined,
    quantity: 1,
  }
}

export function cartAnalyticsItem(
  item: CartItem,
  quantity = item.quantity,
  pricing?: PricedCartLine,
): AnalyticsItem {
  return {
    item_id: item.product.id,
    item_name: item.product.name,
    item_brand: '0210 Gold',
    item_category: item.product.category,
    price: numericPrice(pricing?.unit_price),
    quantity,
    item_variant:
      [pricing?.karat ?? item.selectedKarat, pricing?.weight_grams ? `${pricing.weight_grams} g` : item.selectedWeight ? `${item.selectedWeight} g` : null, item.selectedColor, item.selectedSize].filter(Boolean).join(' / ') || undefined,
  }
}

export function pricedAnalyticsItem(line: PricedCartLine): AnalyticsItem {
  return {
    item_id: line.product_id,
    item_name: line.name,
    item_brand: '0210 Gold',
    price: numericPrice(line.unit_price),
    quantity: line.quantity,
    item_variant: [line.karat, line.weight_grams ? `${line.weight_grams} g` : null, line.color, line.size].filter(Boolean).join(' / ') || undefined,
  }
}
