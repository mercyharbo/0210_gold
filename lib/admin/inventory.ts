import type { InventoryFilters, InventoryItem, InventoryOption } from '@/types/admin-inventory'
import type { SaleSearch } from '@/types/admin-sales'

export function saleProductsKey({ q, page, product_id }: SaleSearch) {
  const params = new URLSearchParams({ page: String(page ?? 1), page_size: '10' })
  if (q?.trim()) params.set('q', q.trim())
  if (product_id) params.set('product_id', product_id)
  return `/api/admin/inventory/sale-products?${params.toString()}`
}

export function inventoryKey(filters: InventoryFilters, page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })

  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim())
  }

  return `/api/admin/inventory/stock?${params.toString()}`
}

export const inventoryStates = {
  in_stock: { label: 'In stock', tone: 'success', source: 'owned_stock' },
  low_stock: { label: 'Low stock', tone: 'warning', source: 'owned_stock' },
  out_of_stock: { label: 'Out of stock', tone: 'destructive', source: 'owned_stock' },
  supplier_available: { label: 'Available', tone: 'success', source: 'supplier' },
  supplier_unavailable: { label: 'Unavailable', tone: 'neutral', source: 'supplier' },
} as const satisfies Record<InventoryItem['availability'], {
  label: string
  tone: string
  source: InventoryItem['availability_mode']
}>

export function optionLabel(option: InventoryOption) {
  if (option.karat && option.weight_grams) {
    const weight = Number(option.weight_grams)
    const maximum = option.max_weight_grams
    const grams = maximum && maximum !== weight ? `${weight}–${maximum}` : weight
    return `${option.karat.toUpperCase()} · ${grams} g`
  }

  return [option.size, option.color].filter(Boolean).join(' · ')
}
