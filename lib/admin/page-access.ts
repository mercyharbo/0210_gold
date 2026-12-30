import { historyAccess } from './inventory-history'
import { z } from 'zod'
import type { AdminAccess, Permission } from '@/types/admin-user-roles'

export function canOpenAdminPage(access: AdminAccess | undefined, path: string) {
  if (!access || access.role === 'customer') return false
  if (access.role === 'super_admin') return true

  const [, , segment, id, mode] = path.split('/')
  const has = (key: Permission) => access.permissions.includes(key)

  switch (segment) {
    case undefined:
    case '':
      return has('dashboard.view')
    case 'notifications':
      return path === '/admin/notifications'
    case 'gold-pricing':
      return (!id || id === 'history') && has('gold_rates.view')
    case 'settings':
      return has('settings.view') || has('gold_rates.view')
    case 'products':
      if (id === 'new') return has('products.create')
      return mode === 'edit' ? has('products.edit') : has('products.view')
    case 'inventory':
      if (path === '/admin/inventory/history') {
        const { movements, reports } = historyAccess(access)
        return movements || reports
      }
      if (path === '/admin/inventory/record-sale') return has('inventory.record_sales')
      if (id === 'sales' && mode && path === `/admin/inventory/sales/${mode}`) {
        return has('inventory.view') && z.uuid().safeParse(mode).success
      }
      return (path === '/admin/inventory' || path === '/admin/inventory/sales') && has('inventory.view')
    case 'product-guides':
      return has('products.view')
    case 'categories':
      return has(id === 'new' ? 'categories.create' : id ? 'categories.edit' : 'categories.view')
    case 'hero-banners':
      return has(id === 'new' ? 'hero_banners.create' : id ? 'hero_banners.edit' : 'hero_banners.view')
    case 'customers':
      return has('customers.view')
    case 'refunds':
      return path === '/admin/refunds' && has('orders.view') && has('orders.manage_refunds')
    case 'orders':
      if (mode === 'refund') {
        return has('orders.view') && has('orders.manage_refunds') && z.uuid().safeParse(id).success
      }
      if (mode === 'procurement') {
        return has('orders.view') && has('orders.manage_procurement') && z.uuid().safeParse(id).success
      }
      return has('orders.view')
    case 'reviews':
      return has('reviews.view')
    default:
      return false
  }
}
