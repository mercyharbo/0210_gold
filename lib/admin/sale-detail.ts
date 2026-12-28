import { affectedCatalogKey } from '@/lib/catalog/cache'
import type { SaleReceipt } from '@/lib/validations/admin-sales'
import type { CloseSale } from '@/types/admin-sales'

export type SaleAction = 'payment' | CloseSale['action']
export type ActionFields = {
  receipt: string
  amount: string
  reason: string
  restock: '' | 'yes' | 'no'
}

export const actionNames = {
  payment: 'Record payment',
  cancelled: 'Cancel sale',
  returned: 'Record return',
} satisfies Record<SaleAction, string>

export function saleDetailKey(id: string, page: number) {
  return `/api/admin/inventory/sales/${encodeURIComponent(id)}?page=${page}&page_size=20`
}

export function affectedBySale(key: unknown, id: string, page: number, restocked: boolean) {
  if (typeof key !== 'string' || key === saleDetailKey(id, page)) return false
  if (key.startsWith('/api/admin/inventory/') || key.startsWith('/api/admin/overview?')) return true
  return restocked && affectedCatalogKey(key, 'products')
}

export function ownedQuantity(sale: SaleReceipt) {
  return sale.lines.reduce((sum, line) =>
    line.snapshot.availability_mode === 'owned_stock' ? sum + line.quantity : sum, 0)
}
