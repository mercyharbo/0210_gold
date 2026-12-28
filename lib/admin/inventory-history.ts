import type { components } from '@/types/api-schema'
import type { AdminAccess } from '@/types/admin-user-roles'

export type MovementPage = components['schemas']['MovementHistory']
export type Entry = components['schemas']['HistoryEntry']
export type Channel = components['schemas']['ChannelData']
export type Period = { date_from: string; date_to: string }
export type MovementFilters = Period & { kind: Entry['kind'] | ''; q: string }

export const kinds = {
  receipt: 'Restock',
  correction: 'Correction',
  sale: 'External sale',
  balance: 'Balance payment',
  website: 'Website purchase',
  cancelled: 'Cancellation',
  returned: 'Return',
  catalog: 'Catalogue change',
} satisfies Record<Entry['kind'], string>

export function historyAccess(access?: AdminAccess) {
  const owner = access?.role === 'super_admin'
  return {
    movements: owner || (access?.role === 'admin' && access.permissions.includes('inventory.view')),
    reports: owner || (access?.role === 'admin' && access.permissions.includes('inventory.reports')),
  }
}

export function monthToDate(now = new Date()): Period {
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
  return { date_from: today.slice(0, 8) + '01', date_to: today }
}

export function movementKey(filters: MovementFilters, page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim())
  }
  return '/api/admin/inventory/movements?' + params
}

export function reportKey(period: Period) {
  return '/api/admin/inventory/channels?' + new URLSearchParams(period)
}
