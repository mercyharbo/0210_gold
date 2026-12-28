import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { detailUi } from './helpers/admin-detail-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'

const load = sourceLoader()
const { nextMilestone, milestoneBody, validDecimal } = load('lib/admin/procurement.ts')
const { procurementSchema } = load('lib/validations/procurement.ts')
const { canOpenAdminPage } = load('lib/admin/page-access.ts')
const url = '/admin/orders/' + order.id + '/procurement'
const accepted = { ...order, acceptance_status: 'accepted', procurement_status: 'pending' }
const report = {
  order_id: order.id, status: 'pending', history: [],
  lines: [{ name: 'Ring', position: 2, quantity: 2, karat: '18k', weight_grams: '2.125' },
    { name: 'Bag', position: 5, quantity: 1 }],
}
const find = (tree, type) => findAll(tree, node => node.type === type)[0]

test('private order route and link require view and procurement grants, even without delivery access', () => {
  const h = detailUi()
  const { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  const access = { role: 'admin', permissions: ['orders.view', 'orders.manage_delivery'] }
  h.access.data.data = access
  assert.equal(canOpenAdminPage(access, url), false)
  assert.equal(find(OrderDetailActions({ order: accepted }), 'Link'), undefined)
  access.permissions[1] = 'orders.manage_procurement'
  assert.ok(canOpenAdminPage(access, url))
  assert.equal(find(OrderDetailActions({ order: accepted }), 'Link').props.href, url)
  assert.equal(OrderDetailActions({ order }), null)
  assert.equal(canOpenAdminPage(access, '/admin/orders/bad/procurement'), false)
  access.permissions.shift()
  assert.equal(canOpenAdminPage(access, url), false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(url), null)
})

test('only the next eligible milestone is offered and packaging unlocks F21 dispatch', () => {
  const { nextOrderStep } = load('lib/commerce/admin-order-detail.ts')
  for (const [status, action] of Object.entries({
    pending: 'ordered', ordered: 'supplier_paid', supplier_paid: 'in_transit', in_transit: 'received',
    received: 'inspect', on_hold: 'inspect', inspected: 'packaged', packaged: null,
  })) {
    const current = { ...accepted, procurement_status: status, fulfilment_status: 'processing' }
    assert.equal(nextMilestone(current, { ...report, status }), action)
    assert.equal(nextOrderStep(current)?.status, status === 'packaged' ? 'shipped' : undefined)
  }
  for (const invalid of [{ id: 'other' }, { status: 'expired' }, { acceptance_status: 'declined' },
    { refund_status: 'manual' }, { fulfilment_status: 'shipped' }, { procurement_status: 'received' }]) {
    assert.equal(nextMilestone({ ...accepted, ...invalid }, report), null)
  }
})

test('references are action-specific and paid amounts retain exact decimals', () => {
  const draft = { reference: '  ID  ', amount: '1234567890123456.01', currency: 'aed' }
  for (const [action, key] of Object.entries({
    ordered: 'supplier_reference', in_transit: 'shipment_reference', received: 'receipt_reference', packaged: 'package_reference',
  })) assert.deepEqual(milestoneBody(action, draft, report), { action, [key]: 'ID' })
  assert.deepEqual(milestoneBody('supplier_paid', draft, report), {
    action: 'supplier_paid', amount: draft.amount, currency: 'AED', payment_reference: 'ID',
  })
  assert.ok(validDecimal(draft.amount, 16, 2))
  for (const invalid of ['0.00', '-1', '1.002', '1e5', '12345678901234567']) assert.equal(validDecimal(invalid, 16, 2), false)
  assert.ok(validDecimal('0.001', 9, 3))
  assert.equal(validDecimal('2.0001', 9, 3), false)
})

test('inspection preserves mixed order positions and individual discrepancies, including missing lines', () => {
  const gold = { design_matches: 'yes', weight_grams: '2.126', karat: '18K' }
  const draft = { note: ' Checked ', lines: [{ pieces: [gold, { ...gold, weight_grams: '2.124' }] }, { pieces: [] }] }
  const body = milestoneBody('inspect', draft, report)
  assert.deepEqual(body.lines, [
    { position: 2, pieces: [{ design_matches: true, weight_grams: '2.126', karat: '18k' },
      { design_matches: true, weight_grams: '2.124', karat: '18k' }] },
    { position: 5, pieces: [] },
  ])
  draft.lines[1].pieces.push({ ...gold, design_matches: 'no' })
  assert.deepEqual(milestoneBody('inspect', draft, report).lines[1].pieces, [{ design_matches: false }])
  const event = { actor_id: 'staff', created_at: order.created_at, sequence: 1, status: 'on_hold', details: body }
  assert.ok(procurementSchema.safeParse({ ...report, history: [event], status: 'on_hold' }).success)
  assert.equal(procurementSchema.safeParse({ ...report, lines: [report.lines[0], report.lines[0]] }).success, false)
  assert.equal(procurementSchema.safeParse({ ...report, history: [{ ...event, details: {} }] }).success, false)
})

function formHarness() {
  const writes = [], toasts = [], refreshes = []
  let review
  const request = { execute: async (...args) => {
    writes.push(args)
    if (writes.length === 1) throw new Error('Network lost')
    const event = { actor_id: 'staff', sequence: 1, status: 'ordered', created_at: order.created_at, details: args[2] }
    return { message: 'Saved by server.', data: { ...report, status: 'ordered', history: [event] } }
  } }
  const ui = sourceLoader({
    react: { useState: () => [review, value => { review = value }] },
    'react-hook-form': { FormProvider: 'Provider', useForm: () => ({ formState: { errors: {} }, handleSubmit: fn => fn }) },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/ui/button': { Button: 'Button' }, '@/components/ui/field': {}, '@/components/ui/textarea': {},
    './inspection-line': {}, './milestone-fields': { MilestoneFields: 'Fields' },
  })
  const { ProcurementForm } = ui('components/admin/procurement/procurement-form.tsx')
  const render = () => ProcurementForm({ report, action: 'ordered', disabled: false, refresh: async saved => {
    refreshes.push(saved)
    throw new Error('List refresh unavailable')
  } })
  return { render, writes, toasts, refreshes }
}

test('review before writing, reuse the key after a network failure and distinguish refresh errors', async () => {
  const h = formHarness()
  find(h.render(), 'form').props.onSubmit({ reference: 'PO-123' })
  assert.equal(h.writes.length, 0)
  for (let i = 0; i < 2; i++) {
    findAll(h.render(), node => node.type === 'Button').at(-1).props.onClick()
    await new Promise(setImmediate)
  }
  assert.equal(h.writes.length, 2)
  assert.deepEqual(h.writes[0], h.writes[1])
  assert.deepEqual(h.writes[0].slice(0, 3), ['post', '/api/admin/procurement/' + order.id, { action: 'ordered', supplier_reference: 'PO-123' }])
  assert.ok(h.writes[0][3].headers['Idempotency-Key'])
  assert.equal(h.refreshes[0].status, 'ordered')
  assert.deepEqual(h.toasts[1], ['Saved by server.', 'success'])
  assert.equal(h.toasts[2][1], 'warning')
})

test('private page suppresses stale records after lost access and blocks writes while out of sync', async () => {
  const orderRead = { data: { data: accepted } }
  const progress = { data: { data: report } }
  const keys = []
  const ui = sourceLoader({
    'next/link': { default: 'Link' },
    swr: { useSWRConfig: () => ({}) },
    '@/components/admin/orders/order-detail-loading': { OrderDetailLoading: 'Loading' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Error' },
    '@/components/ui/button': { Button: 'Button' },
    '@/hooks/use-admin-endpoint': {
      useAdminOrder: () => orderRead,
      useAdminProcurement: key => { keys.push(key); return progress },
    },
    './inspection-line': { LineSummary: 'Line' },
    './procurement-form': { ProcurementForm: 'Form' },
    './procurement-history': { ProcurementHistory: 'History' },
  })
  const { SupplierProcurement } = ui('components/admin/procurement/supplier-procurement.tsx')
  const render = () => SupplierProcurement({ orderId: order.id })
  assert.equal(find(render(), 'Form').props.action, 'ordered')
  assert.equal(keys[0], order.id)
  progress.error = { status: 503, message: 'Refresh failed' }
  assert.equal(find(render(), 'Form').props.disabled, true)
  progress.error = { status: 403, message: 'Access revoked' }
  assert.equal(render().type, 'Error')
  progress.error = undefined
  orderRead.data.data = { ...accepted, procurement_status: 'received' }
  assert.equal(find(render(), 'Form'), undefined)
  orderRead.data.data = order
  render()
  assert.equal(keys.at(-1), null)
  const route = sourceLoader({
    '@/components/admin/procurement/supplier-procurement': { SupplierProcurement: 'Procurement' },
    '@/lib/seo': { privateRobots: { index: false, follow: false } },
  })('app/(admin)/admin/orders/[id]/procurement/page.tsx')
  assert.equal(route.metadata.robots.index, false)
  assert.equal((await route.default({ params: Promise.resolve({ id: order.id }) })).props.orderId, order.id)
})
