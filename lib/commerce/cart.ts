import { validRangeWeight } from '@/lib/catalog/weight-selection'
import type { CartItem, CartProductSnapshot } from '@/types/cart'
import type { CartLine, PricedCartLine } from '@/types/commerce'
import type { CatalogProduct } from '@/types/catalog'

export function cartProductSnapshot(product: CatalogProduct): CartProductSnapshot {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    category: product.category.name,
    imageSrc: product.images[0]?.url || '',
    imageAlt: product.images[0]?.alt || product.name,
  }
}

export function cartLines(items: CartItem[]): CartLine[] {
  return items.map<CartLine>((item) => {
    const karat = item.selectedKarat || null
    if (karat && !/^(?:[1-9]|1[0-9]|2[0-4])k$/.test(karat)) {
      throw new Error('Re-select the karat for this piece from its product page.')
    }
    return {
      product_id: item.product.id,
      quantity: item.quantity,
      size: item.selectedSize || null,
      color: item.selectedColor || null,
      karat,
      ...(item.selectedVariantId ? { variant_id: item.selectedVariantId } : {}),
      ...(item.selectedGoldOptionId ? { gold_option_id: item.selectedGoldOptionId } : {}),
      ...(item.selectedRangeWeight !== undefined ? { weight_grams: item.selectedRangeWeight } : {}),
    }
  })
}

export function matchingLine(item: CartItem, line: CartLine | PricedCartLine) {
  return (
    item.product.id === line.product_id &&
    (item.selectedVariantId || null) === (line.variant_id || null) &&
    (item.selectedSize || null) === line.size &&
    (item.selectedColor || null) === line.color &&
    (item.selectedKarat || null) === line.karat &&
    (item.selectedGoldOptionId || null) === (line.gold_option_id || null) &&
    (item.selectedRangeWeight === undefined
      ? typeof line.weight_grams !== 'number' && (line.weight_grams == null || item.selectedWeight == null || Number(item.selectedWeight) === Number(line.weight_grams))
      : item.selectedRangeWeight === Number(line.weight_grams))
  )
}

export function validCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object' || !('product' in value) || !('quantity' in value)) return false
  const product = value.product
  return Boolean(
    product &&
    typeof product === 'object' &&
    ['id', 'slug', 'name', 'category', 'imageSrc', 'imageAlt'].every(
      (key) => key in product && typeof product[key as keyof typeof product] === 'string',
    ) &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    value.quantity <= 10000 &&
    (!('selectedRangeWeight' in value) || value.selectedRangeWeight === undefined || (
      typeof value.selectedRangeWeight === 'number' && validRangeWeight(String(value.selectedRangeWeight), 999999999)
    )) &&
    ['selectedVariantId', 'selectedSize', 'selectedColor', 'selectedKarat', 'selectedGoldOptionId', 'selectedWeight'].every(
      (key) =>
        !(key in value) ||
        value[key as keyof typeof value] === undefined ||
        typeof value[key as keyof typeof value] === 'string',
    ),
  )
}
