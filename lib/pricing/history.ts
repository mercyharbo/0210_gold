import type { RateVersion } from '@/types/pricing-history'
import { formatServerMoney } from '@/lib/commerce/money'
import { watInput } from './gold-pricing'

export const methodLabels = {
  manual: 'Manual',
  supplier_markup: 'Supplier markup',
  market_markup: 'Market markup',
  custom: 'Custom approval',
  market: 'Market approval',
  imported: 'Imported',
  removed: 'Removed',
  unknown: 'Not recorded',
} satisfies Record<RateVersion['method'], string>

export const emptyFilters = {
  karat: '',
  basis: '',
  method: '',
  actor_id: '',
  date_from: '',
  date_to: '',
}

export type HistoryFilters = typeof emptyFilters

export function pricingHistoryKey(filters: HistoryFilters, page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: '24' })
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }

  return '/api/admin/gold-rate-history?' + params.toString()
}

export const presets = ['Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'This month'] as const

export function dateRange(preset: typeof presets[number], now: number) {
  const today = watInput(now).slice(0, 10)
  const days = { Today: 0, Yesterday: 1, 'Last 7 days': 6, 'Last 30 days': 29, 'This month': 0 }
  const start = preset === 'This month'
    ? today.slice(0, 8) + '01'
    : watInput(now - days[preset] * 86400000).slice(0, 10)

  return { date_from: start, date_to: preset === 'Yesterday' ? start : today }
}

export function actorLabel(name: string | null, id?: string | null) {
  return name?.trim() || (id ? 'Admin · ' + id.slice(-8) : 'Not recorded')
}

export function versionPrice(row: RateVersion) {
  return row.action === 'removed' ? 'Removed' : formatServerMoney(row.rate)
}

export function changeLabel(row: RateVersion) {
  if (row.action === 'removed') return 'Removed'
  if (row.change_percent === null || row.change === null) return 'No comparison'
  if (Number(row.change) === 0) return 'Unchanged'
  return (row.change.startsWith('-') ? 'Down ' : 'Up ') + row.change_percent.replace(/^-/, '') + '%'
}
