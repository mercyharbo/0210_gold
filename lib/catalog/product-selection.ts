import type { CatalogProduct } from '@/types/catalog'

type Variant = NonNullable<CatalogProduct['variants']>[number]
type GoldOption = NonNullable<CatalogProduct['gold_options']>[number]

export function selectedVariant(product: CatalogProduct, size?: string | null, color?: string | null) {
  return product.variants?.find(row =>
    (row.size ?? null) === (size ?? null) && (row.color ?? null) === (color ?? null),
  )
}

export function selectionImages(product: CatalogProduct, variant?: Variant) {
  const images = variant?.image_ids?.flatMap(id => product.images.filter(image => image.media_id === id))
  return images?.length ? images : product.images
}

export function goldAvailable(product: CatalogProduct, option: GoldOption) {
  return product.availability_mode === 'supplier'
    ? product.supplier_available && option.supplier_available
    : option.available_stock > 0
}

export function availableQuantity(product: CatalogProduct, variant?: Variant, gold?: GoldOption) {
  const supplier = product.availability_mode === 'supplier'
  if (supplier && !product.supplier_available) return 0
  if (variant) return variant.available ? (supplier ? 10000 : variant.available_stock) : 0
  if (gold) return goldAvailable(product, gold) ? (supplier ? 10000 : gold.available_stock) : 0
  if (product.variant_revision && !product.variants?.some(row => row.available)) return 0
  if (product.uses_gold_options && !product.gold_options?.some(row => goldAvailable(product, row))) return 0
  return supplier ? 10000 : product.stock
}
