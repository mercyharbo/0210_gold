import type { CatalogProduct } from '@/types/catalog'
import type { AnalyticsItem } from '@/types/analytics'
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

export function cartAnalyticsItem(item: CartItem, quantity = item.quantity): AnalyticsItem {
  return {
    item_id: item.product.id,
    item_name: item.product.name,
    item_brand: '0210 Gold',
    item_category: item.product.category,
    price: numericPrice(item.unitPrice ?? item.product.price),
    quantity,
    item_variant: [item.selectedKarat, item.selectedColor, item.selectedSize].filter(Boolean).join(' / ') || undefined,
  }
}
