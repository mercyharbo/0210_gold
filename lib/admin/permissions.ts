import type { AssignableRole, Permission, UserRole } from '@/types/admin-user-roles'

type PermissionGroup = {
  module: string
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
  { module: 'inventory', label: 'Inventory', actions: [
    { key: 'inventory.view', label: 'View' },
    { key: 'inventory.record_sales', label: 'Record sales' },
    { key: 'inventory.adjust', label: 'Adjust' },
    { key: 'inventory.reports', label: 'Reports' },
  ] },
  { module: 'categories', label: 'Categories', actions: [...catalogActions('categories')] },
  { module: 'hero_banners', label: 'Hero banners', actions: [...catalogActions('hero_banners')] },
  {
    module: 'orders',
    label: 'Orders',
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
    actions: [{ key: 'gold_rates.view', label: 'View' }, { key: 'gold_rates.update', label: 'Update' }],
  },
  {
    module: 'settings',
    label: 'Settings',
    actions: [{ key: 'settings.view', label: 'View' }, { key: 'settings.update', label: 'Update' }],
  },
]

export const permissionKeys = permissionGroups.flatMap((group) => group.actions.map((action) => action.key))

export const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  super_admin: 'Super admin',
  customer: 'Customer',
}

export const filterRoles: UserRole[] = ['admin', 'super_admin', 'customer']
export const assignableRoles: AssignableRole[] = ['admin', 'customer']
