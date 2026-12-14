import type { RoleFilter } from '@/types/admin-user-roles'

const PAGE_SIZE = '24'
const adminUsersPath = '/api/admin/users'

export const adminAccessKey = '/api/admin/access'

// "All roles" is omitted, never sent as an empty value.
export function adminUsersQuery({ search, role, page }: { search: string; role: RoleFilter; page: number }) {
  const query = new URLSearchParams({ page: String(page), page_size: PAGE_SIZE })
  const q = search.trim().slice(0, 200)

  if (q) query.set('q', q)
  if (role !== 'all') query.set('role', role)
  return query.toString()
}

export function adminUsersKey(query: string) {
  return `${adminUsersPath}?${query}`
}

export function isAdminUsersKey(key: unknown) {
  return typeof key === 'string' && key.startsWith(`${adminUsersPath}?`)
}

// Identity IDs are opaque strings, so they are encoded rather than validated.
export function userAccessPath(id: string) {
  return `/admin/users/${encodeURIComponent(id)}/access`
}
