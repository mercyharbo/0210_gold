import type { CatalogPurity, CatalogRate } from '@/types/catalog'
import { formatServerMoney } from '@/lib/commerce/money'

export type Basis = CatalogRate['basis']
export const filters = ['All', 'Enabled', 'Disabled', 'Missing selling', 'Expired selling', 'Supplier', 'Selling'] as const
export type RateFilter = typeof filters[number]

export function rateStatus(rate: CatalogRate | undefined, now: number) {
  if (!rate) return 'Missing'
  if (rate.expires_at && Date.parse(rate.expires_at) <= now) return 'Expired'
  return 'Current'
}

export function pricingRows(purities: CatalogPurity[], rates: CatalogRate[], now: number) {
  return Array.from({ length: 24 }, (_, index) => {
    const karat = String(index + 1) + 'k'
    const enabled = purities.some((row) => row.karat === karat && row.is_active)
    const selling = rates.find((row) => row.karat === karat && row.basis === 'selling')
    const supplier = rates.find((row) => row.karat === karat && row.basis === 'supplier')

    return { karat, enabled, supplier, selling, status: enabled ? rateStatus(selling, now) : 'Disabled' }
  })
}

export type PricingRow = ReturnType<typeof pricingRows>[number]

export function matches(row: PricingRow, filter: RateFilter) {
  switch (filter) {
    case 'Enabled': return row.enabled
    case 'Disabled': return !row.enabled
    case 'Missing selling': return row.status === 'Missing'
    case 'Expired selling': return row.status === 'Expired'
    case 'Supplier': return Boolean(row.supplier)
    case 'Selling': return Boolean(row.selling)
    case 'All': return true
  }
}

export function watInput(now: number) {
  return new Date(now + 3600000).toISOString().slice(0, 16)
}

export function wat(value?: string | null) {
  return value ? new Date(value).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short',
  }) + ' WAT' : 'Not recorded'
}

// Compare entered rates only. FastAPI calculates every product price.
function kobo(value: string) {
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(2, '0'))
}

function hundredths(value: bigint) {
  const digits = value.toString().padStart(3, '0')
  return digits.slice(0, -2) + '.' + digits.slice(-2)
}

export function rateChange(previous: string, proposed: string) {
  const base = kobo(previous)
  const delta = kobo(proposed) - base
  if (!delta) return 'No change in amount'

  const sign = delta < 0 ? '-' : '+'
  const amount = delta < 0 ? -delta : delta
  const percentage = (amount * BigInt(10000) + base / BigInt(2)) / base
  return sign + formatServerMoney(hundredths(amount)) + ' (' + sign + hundredths(percentage) + '%)'
}

export function needsReview(expiry: string | null | undefined, now: number) {
  if (!expiry) return false
  const left = Date.parse(expiry) - now
  return left > 0 && left <= 24 * 60 * 60 * 1000
}
