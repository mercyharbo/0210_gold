import { canOpenAdminPage } from '@/lib/admin/page-access'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import type { CatalogGuide } from '@/types/catalog'
import type { AdminAccess } from '@/types/admin-user-roles'

export function guidePermissions(access?: AdminAccess) {
  const view = canOpenAdminPage(access, '/admin/product-guides')
  return {
    view,
    edit: view && (access?.role === 'super_admin' || access?.permissions.includes('products.edit') === true),
  }
}

export const guideKinds = ['care', 'sizing', 'authenticity'] as const satisfies readonly CatalogGuide['kind'][]

export const guideLabels: Record<CatalogGuide['kind'], string> = {
  care: 'Care',
  sizing: 'Sizing',
  authenticity: 'Authenticity',
}

export function isGuideKind(value: string): value is CatalogGuide['kind'] {
  return guideKinds.some((kind) => kind === value)
}

export function guideQuery(kind: '' | CatalogGuide['kind'], page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: '24' })
  if (kind) params.set('kind', kind)
  return params.toString()
}

export function affectedGuideKey(key: unknown) {
  return typeof key === 'string' && (key.startsWith('/api/admin/product-guides') || affectedCatalogKey(key, 'products'))
}
