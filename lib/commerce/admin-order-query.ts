import type { AdminOrderFilters } from '@/stores/admin-orders-ui'

export function adminOrdersQuery(filters: AdminOrderFilters, search = filters.search) {
  const query = new URLSearchParams({ page: String(filters.page), page_size: '24', sort: filters.sort })
  for (const [name, value] of [
    ['q', search.trim()], ['status', filters.status], ['fulfilment_status', filters.fulfilment_status],
    ['acceptance_status', filters.acceptance_status],
    ['procurement_status', filters.procurement_status],
    ['refund_status', filters.refund_status],
    ['checkout_type', filters.checkout_type], ['date_from', filters.date_from], ['date_to', filters.date_to],
  ]) {
    if (value) query.set(name, value)
  }
  return query.toString()
}

export function orderFilterCount(filters: AdminOrderFilters) {
  return [
    filters.status, filters.acceptance_status, filters.procurement_status, filters.refund_status,
    filters.fulfilment_status, filters.checkout_type, filters.date_from || filters.date_to,
    filters.sort !== 'newest',
  ].filter(Boolean).length
}

export function orderDateError(dateFrom: string, dateTo: string) {
  return dateFrom && dateTo && dateFrom > dateTo ? 'Choose an end date on or after the start date.' : ''
}
