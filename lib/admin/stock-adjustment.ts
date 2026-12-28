import { z } from 'zod'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import type { AdminAccess } from '@/types/admin-user-roles'
import type { InventoryItem, InventoryOption, StockAdjustment } from '@/types/admin-inventory'

type Reason = StockAdjustment['reason_code']

export const actions = { receipt: 'Restock', increase: 'Increase stock', decrease: 'Decrease stock' }
export const reasons = {
  received: 'New stock received',
  purchased: 'Additional stock purchased',
  count_error: 'Counting error',
  recovered: 'Missing stock recovered',
  damaged: 'Damaged',
  missing: 'Missing',
  stolen: 'Stolen',
  other: 'Other',
} satisfies Record<Reason, string>

export type AdjustmentFields = {
  option: string
  action: keyof typeof actions
  quantity: string
  code: Reason | ''
  notes: string
}

export const allowedReasons: Record<AdjustmentFields['action'], Reason[]> = {
  receipt: ['received', 'purchased', 'other'],
  increase: ['count_error', 'recovered', 'other'],
  decrease: ['count_error', 'damaged', 'missing', 'stolen', 'other'],
}

export function canAdjust(access?: AdminAccess) {
  return access?.role === 'super_admin' || (access?.role === 'admin' &&
    access.permissions.includes('inventory.adjust') && access.permissions.includes('inventory.view'))
}

export function stockChange(product: InventoryItem, option: InventoryOption | undefined, fields: AdjustmentFields) {
  const quantity = Number(fields.quantity)
  const target = option ?? product
  if (!/^[1-9]\d*$/.test(fields.quantity) || !Number.isSafeInteger(quantity)) return null
  if (product.availability_mode !== 'owned_stock' || product.physical === null || target.available === null) return null
  if (product.options.length && !option) return null
  if (fields.action === 'decrease') {
    return quantity <= Math.min(target.available, product.available ?? 0) ? -quantity : null
  }
  return product.physical + quantity <= 2147483647 ? quantity : null
}

export function adjustmentBody(product: InventoryItem, fields: AdjustmentFields): StockAdjustment | null {
  const option = product.options.find(row => row.id === fields.option)
  const change = stockChange(product, option, fields)
  const notes = fields.notes.trim()
  if (!change || product.physical === null || !fields.code || !allowedReasons[fields.action].includes(fields.code)) return null
  if ((fields.code === 'other' && !notes) || notes.length > 500) return null

  return {
    product_id: product.id,
    expected_stock: product.physical,
    ...(option && {
      expected_option_stock: option.physical,
      ...(option.karat ? { gold_option_id: option.id } : { variant_id: option.id }),
    }),
    kind: fields.action === 'receipt' ? 'receipt' : 'correction',
    change,
    reason_code: fields.code,
    reason: notes,
  }
}

const movement = z.object({
  id: z.uuid(),
  product_id: z.uuid(),
  variant_id: z.uuid().nullish(),
  gold_option_id: z.uuid().nullish(),
  stock_before: z.number().int().nonnegative(),
  stock_after: z.number().int().nonnegative(),
  kind: z.enum(['receipt', 'correction']),
  reason_code: z.string(),
})

export function matchesAdjustment(data: unknown, body: StockAdjustment) {
  const row = movement.parse(data)
  return row.product_id === body.product_id && row.kind === body.kind &&
    (row.variant_id ?? null) === (body.variant_id ?? null) &&
    (row.gold_option_id ?? null) === (body.gold_option_id ?? null) &&
    row.stock_before === body.expected_stock && row.stock_after === body.expected_stock + body.change &&
    row.reason_code === body.reason_code
}

export function affectedByAdjustment(key: unknown) {
  return affectedCatalogKey(key, 'products') ||
    (typeof key === 'string' && (key.startsWith('/api/admin/overview') || key.startsWith('/api/admin/inventory/movements')))
}
