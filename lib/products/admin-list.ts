import { canOpenAdminPage } from '@/lib/admin/page-access'
import type { AdminAccess } from '@/types/admin-user-roles'

export function productPermissions(access?: AdminAccess) {
  const admin = access?.role === 'admin'
  const owner = access?.role === 'super_admin'

  return {
    create: canOpenAdminPage(access, '/admin/products/new'),
    edit: owner || (admin && access.permissions.includes('products.edit')),
    delete: owner || (admin && access.permissions.includes('products.delete')),
  }
}

export type ProductPermissions = ReturnType<typeof productPermissions>

export function productListPending(
  requested: string | null,
  current: string | null,
  loading: boolean,
  validating: boolean,
) {
  return !current || requested !== current || loading || validating
}
