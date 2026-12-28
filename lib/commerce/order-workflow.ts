import type { AdminOrder, AdminOrderQuery } from '@/types/admin-orders'

export const acceptanceLabels = {
  pending: 'Pending decision',
  accepted: 'Accepted',
  declined: 'Declined',
  not_required: 'Not required',
} satisfies Record<NonNullable<AdminOrderQuery['acceptance_status']>, string>

export const procurementLabels = {
  pending: 'Awaiting supplier order',
  ordered: 'Ordered from supplier',
  supplier_paid: 'Supplier paid',
  in_transit: 'In transit from supplier',
  received: 'Received from supplier',
  on_hold: 'Inspection on hold',
  inspected: 'Inspected',
  packaged: 'Packaged',
} satisfies Record<NonNullable<AdminOrderQuery['procurement_status']>, string>

export const refundLabels = {
  requested: 'Requested',
  submitting: 'Submitting',
  processing: 'Processing',
  failed: 'Failed',
  confirmed: 'Confirmed',
  review: 'Needs review',
  manual: 'Manual follow-up',
} satisfies Record<NonNullable<AdminOrderQuery['refund_status']>, string>

export function statusOptions<T extends string>(labels: Record<T, string>, all: string) {
  return [
    { value: '' as const, label: all },
    ...(Object.keys(labels) as T[]).map(value => ({ value, label: labels[value] })),
  ]
}

export function workflowSummary(order: AdminOrder) {
  const acceptance = order.acceptance_status
  const procurement = order.procurement_status
  const refund = order.refund_status
  const canFulfil = order.status === 'paid' && acceptance !== 'declined' && acceptance !== 'pending'
  return {
    decision: acceptance ? acceptanceLabels[acceptance] : 'Not required',
    supplier: procurement ? procurementLabels[procurement] : null,
    refund: refund ? refundLabels[refund] : order.refund_required ? 'Required' : null,
    canFulfil,
  }
}
