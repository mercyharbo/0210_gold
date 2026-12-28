import type { RecordedSale, SaleFilters } from '@/types/admin-sales'

export const channels = {
  offline: 'Offline',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
} satisfies Record<RecordedSale['channel'], string>

export const statuses = {
  deposit: 'Deposit received',
  completed: 'Paid in full',
  cancelled: 'Cancelled',
  returned: 'Returned',
} satisfies Record<RecordedSale['status'], string>

export function saleHistoryKey(filters: SaleFilters, page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: '20' })

  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.channel) params.set('channel', filters.channel)
  if (filters.status) params.set('status', filters.status)
  if (filters.date_from) params.set('date_from', filters.date_from)
  if (filters.date_to) params.set('date_to', filters.date_to)
  if (filters.outstanding_only) params.set('outstanding_only', 'true')

  return '/api/admin/inventory/sales?' + params.toString()
}

export function invalidDates({ date_from, date_to }: SaleFilters) {
  return Boolean(date_from && date_to && date_from > date_to)
}
