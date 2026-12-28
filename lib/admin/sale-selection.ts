import type { SaleProduct } from '@/lib/validations/sale-products'
import type { DraftLine } from '@/types/admin-sales'
import type { CartLine } from '@/types/commerce'

export type Choice = {
  variant: string
  gold: string
  weight: string
  size: string
  color: string
  karat: string
  quantity: string
}

export function availability(product: SaleProduct) {
  if (product.availability_mode === 'supplier') {
    return product.supplier_available ? 'Supplier-backed' : 'Supplier unavailable'
  }
  return product.available_stock ? `${product.available_stock} available` : 'Out of stock'
}

export function initialChoice(product: SaleProduct): Choice {
  const only = <T,>(values: T[]) => values.length === 1 ? values[0] : undefined
  return {
    variant: only(product.variants)?.id ?? '',
    gold: only(product.gold_options)?.id ?? '',
    weight: '',
    size: only(product.sizes) ?? '',
    color: only(product.colors) ?? '',
    karat: only(product.gold_karats) ?? '',
    quantity: '1',
  }
}

export function saleSelection(product: SaleProduct, choice: Choice) {
  const variant = product.variants.find((option) => option.id === choice.variant)
  const gold = product.gold_options.find((option) => option.id === choice.gold)
  const maximum = gold?.max_weight_grams
  const supplier = product.availability_mode === 'supplier'
  const remaining = supplier ? null : variant?.available_stock ?? gold?.available_stock ?? product.available_stock
  const available = supplier ? product.supplier_available : Boolean(remaining)
  const shared = !product.variant_revision
  const karat = gold?.karat ?? (shared ? choice.karat : '')
  const weight = maximum ? Number(choice.weight) : null
  const grams = weight ?? (gold ? Number(gold.weight_grams) : Number(product.gold_weight_grams))
  const weightValid = !maximum || (/^\d{1,9}(?:\.\d{1,3})?$/.test(choice.weight) &&
    weight !== null && weight >= 1 && weight <= maximum)
  const quantity = Number(choice.quantity)
  const limit = Math.min(remaining ?? 10000, 10000)
  const quantityValid = /^\d+$/.test(choice.quantity) && quantity >= 1 && quantity <= limit
  const selected = shared
    ? (!product.uses_gold_options || !!gold) && (!product.gold_karats.length || !!karat) &&
      (!product.sizes.length || !!choice.size) && (!product.colors.length || !!choice.color)
    : Boolean(variant)
  const item: CartLine = { product_id: product.id, quantity }

  if (variant) {
    item.variant_id = variant.id
  } else {
    if (gold) item.gold_option_id = gold.id
    if (maximum) item.weight_grams = choice.weight
    if (karat && !gold) item.karat = karat
    if (choice.size) item.size = choice.size
    if (choice.color) item.color = choice.color
  }

  const image = product.images.find((image) => variant?.image_ids.includes(image.media_id)) ?? product.images[0]
  const selection = [
    karat.toUpperCase(), grams ? `${grams} g` : '', variant?.size ?? choice.size, variant?.color ?? choice.color,
  ].filter(Boolean).join(' · ')

  function draft(price: string): DraftLine {
    return {
      item, selection, name: product.name, sku: variant?.sku ?? product.sku ?? null,
      imageUrl: image?.url ?? null, availability_mode: product.availability_mode,
      websitePrice: price, unit_price: price,
    }
  }

  return {
    draft, available, selected, weightValid, quantityValid, remaining, limit, variant, gold, maximum, karat, weight,
  }
}

export function selectionKey(item: CartLine) {
  return JSON.stringify([
    item.product_id, item.variant_id, item.gold_option_id, item.weight_grams == null ? null : Number(item.weight_grams),
    item.variant_id ? null : item.size, item.variant_id ? null : item.color, item.gold_option_id ? null : item.karat,
  ])
}
