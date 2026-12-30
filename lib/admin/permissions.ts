import type { AssignableRole, Permission, UserRole } from '@/types/admin-user-roles'

type PermissionGroup = {
  module: string
  description?: string
  label: string
  actions: { key: Permission; label: string }[]
}

const catalogActions = (module: 'products' | 'categories' | 'hero_banners') => [
  { key: `${module}.view`, label: 'View' },
  { key: `${module}.create`, label: 'Create' },
  { key: `${module}.edit`, label: 'Edit' },
  { key: `${module}.delete`, label: 'Delete' },
] as const

// Mirrors backend/app/core/permissions.py. FastAPI enforces these keys; the UI only displays them.
export const permissionGroups: PermissionGroup[] = [
  { module: 'dashboard', label: 'Dashboard', actions: [{ key: 'dashboard.view', label: 'View' }] },
  { module: 'products', label: 'Products', actions: [...catalogActions('products')] },
  {
    module: 'inventory',
    label: 'Inventory',
    description: 'Recording sales includes collecting balances, cancelling sales and recording returns. Stock adjustments and channel reports are separate.',
    actions: [
      { key: 'inventory.view', label: 'View' },
      { key: 'inventory.record_sales', label: 'Record sales' },
      { key: 'inventory.adjust', label: 'Adjust stock' },
      { key: 'inventory.reports', label: 'Channel reports' },
    ],
  },
  { module: 'categories', label: 'Categories', actions: [...catalogActions('categories')] },
  { module: 'hero_banners', label: 'Hero banners', actions: [...catalogActions('hero_banners')] },
  {
    module: 'orders',
    label: 'Orders',
    description: 'Manage delivery includes accepting or declining orders. Procurement and refund cases each require separate access.',
    actions: [
      { key: 'orders.view', label: 'View' },
      { key: 'orders.manage_delivery', label: 'Manage delivery' },
      { key: 'orders.reconcile_payments', label: 'Reconcile payments' },
      { key: 'orders.manage_refunds', label: 'Manage refunds' },
      { key: 'orders.manage_procurement', label: 'Manage procurement' },
    ],
  },
  {
    module: 'customers',
    label: 'Customers',
    actions: [
      { key: 'customers.view', label: 'View' },
      { key: 'customers.view_order_history', label: 'View order history' },
    ],
  },
  {
    module: 'reviews',
    label: 'Reviews',
    actions: [
      { key: 'reviews.view', label: 'View' },
      { key: 'reviews.approve', label: 'Approve' },
      { key: 'reviews.reject', label: 'Reject' },
    ],
  },
  {
    module: 'gold_rates',
    label: 'Gold rates',
    description: 'Staff can view selling rates and history. Supplier costs, market rates and the calculator stay restricted to super admins.',
    actions: [{ key: 'gold_rates.view', label: 'View' }, { key: 'gold_rates.update', label: 'Update selling rates' }],
  },
  {
    module: 'settings',
    label: 'Settings',
    actions: [{ key: 'settings.view', label: 'View' }, { key: 'settings.update', label: 'Update' }],
  },
]

export const permissionKeys = permissionGroups.flatMap((group) => group.actions.map((action) => action.key))

export function changePermission(current: Permission[], key: Permission, checked: boolean) {
  const next = new Set(current)
  const view = permissionKeys.find(item => item === key.split('.')[0] + '.view')
  if (checked && view) {
    next.add(view)
    next.add(key)
  } else if (!checked) {
    if (key === view && current.some(item => item !== key && item.split('.')[0] === key.split('.')[0])) {
      return current
    }
    next.delete(key)
  }
  return permissionKeys.filter(item => next.has(item))
}

export const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  super_admin: 'Super admin',
  customer: 'Customer',
}

export const filterRoles: UserRole[] = ['admin', 'super_admin', 'customer']
export const assignableRoles: AssignableRole[] = ['admin', 'customer']
