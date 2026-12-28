import type { AdminOrder } from '@/types/admin-orders'
import type { Action, Procurement, Update } from '@/lib/validations/procurement'

const steps: Record<Procurement['status'], Action | null> = {
  pending: 'ordered',
  ordered: 'supplier_paid',
  supplier_paid: 'in_transit',
  in_transit: 'received',
  received: 'inspect',
  on_hold: 'inspect',
  inspected: 'packaged',
  packaged: null,
}

export const titles = {
  ordered: 'Record supplier order',
  supplier_paid: 'Record supplier payment',
  in_transit: 'Record shipment to Nigeria',
  received: 'Confirm receipt',
  inspect: 'Record inspection',
  packaged: 'Confirm packaging',
} satisfies Record<Action, string>

export const references = {
  ordered: ['supplier_reference', 'Supplier order reference'],
  supplier_paid: ['payment_reference', 'Payment reference'],
  in_transit: ['shipment_reference', 'Shipment reference'],
  received: ['receipt_reference', 'Receipt reference'],
  packaged: ['package_reference', 'Package reference'],
} as const

export function nextMilestone(order: AdminOrder, report: Procurement) {
  if (order.id !== report.order_id || order.procurement_status !== report.status ||
    order.status !== 'paid' || order.acceptance_status !== 'accepted' || order.refund_status ||
    !['unfulfilled', 'processing'].includes(order.fulfilment_status)) return null
  return steps[report.status]
}

export type Observation = { design_matches: string; karat: string; weight_grams: string }
export type Draft = {
  reference: string
  amount: string
  currency: string
  note: string
  lines: { pieces: Observation[] }[]
}

export function validDecimal(input: string, integerDigits: number, places: number) {
  return new RegExp(`^\\d{1,${integerDigits}}(?:\\.\\d{1,${places}})?$`).test(input) && /[1-9]/.test(input)
}

export function milestoneBody(action: Action, values: Draft, report: Procurement): Update {
  const reference = action === 'inspect' ? '' : values.reference.trim()
  switch (action) {
    case 'ordered': return { action, supplier_reference: reference }
    case 'supplier_paid': return {
      action, payment_reference: reference, amount: values.amount.trim(), currency: values.currency.trim().toUpperCase(),
    }
    case 'in_transit': return { action, shipment_reference: reference }
    case 'received': return { action, receipt_reference: reference }
    case 'packaged': return { action, package_reference: reference }
    case 'inspect': return {
      action,
      note: values.note.trim(),
      lines: report.lines.map((line, index) => ({
        position: line.position,
        pieces: values.lines[index].pieces.map(piece => ({
          design_matches: piece.design_matches === 'yes',
          ...(line.karat || line.weight_grams ? {
            weight_grams: piece.weight_grams.trim(),
            karat: piece.karat.trim().toLowerCase(),
          } : {}),
        })),
      })),
    }
  }
}

export function describeUpdate(body: Update) {
  switch (body.action) {
    case 'ordered': return `Supplier order · ${body.supplier_reference}`
    case 'supplier_paid': return `${body.currency} ${body.amount} · ${body.payment_reference}`
    case 'in_transit': return `Shipment · ${body.shipment_reference}`
    case 'received': return `Receipt · ${body.receipt_reference}`
    case 'packaged': return `Package · ${body.package_reference}`
    case 'inspect': return body.note
  }
}
