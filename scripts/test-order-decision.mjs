import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'
import { detailUi } from './helpers/admin-detail-harness.mjs'

const load = sourceLoader()
const logic = load('lib/commerce/admin-order-detail.ts')
const { adminOrderSchema, decisionNoteSchema } = load('lib/validations/admin-orders.ts')
const pending = { ...order, acceptance_status: 'pending' }
const accepted = { ...order, acceptance_status: 'accepted' }
const find = (tree, type) => findAll(tree, node => node.type === type)[0]

test('paid, pending and unfulfilled are all required to decide', () => {
  assert.equal(logic.canDecide(pending), true)
  for (const change of [{ status: 'awaiting_payment' }, { status: 'payment_review' }, { status: 'cancelled' },
    { fulfilment_status: 'processing' }, { acceptance_status: 'declined' }, accepted, { acceptance_status: 'not_required' }]) {
    assert.equal(logic.canDecide({ ...pending, ...change }), false)
  }
  assert.equal(logic.nextOrderStep(pending), null)
  assert.equal(logic.nextOrderStep({ ...order, acceptance_status: 'declined' }), null)
  assert.equal(logic.nextOrderStep(accepted).status, 'processing')
  const { procurementLabels } = load('lib/commerce/order-workflow.ts')
  for (const procurement_status of Object.keys(procurementLabels)) {
    const next = logic.nextOrderStep({ ...accepted, fulfilment_status: 'processing', procurement_status })
    assert.equal(next?.status, procurement_status === 'packaged' ? 'shipped' : undefined)
  }
})

test('view, delivery and reconciliation permissions are independent and stale permissions fail closed', () => {
  const h = detailUi()
  const { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  const unpaid = { ...order, status: 'expired', payment_attempts: [{ checkout_id: 'session', status: 'unknown' }] }
  const permissions = ['orders.view']
  h.access.data.data = { role: 'admin', permissions }
  for (const value of [pending, accepted, unpaid]) assert.equal(OrderDetailActions({ order: value }), null)
  permissions.push('orders.manage_delivery')
  assert.ok(OrderDetailActions({ order: pending }))
  assert.ok(OrderDetailActions({ order: accepted }))
  assert.equal(OrderDetailActions({ order: unpaid }), null)
  permissions[1] = 'orders.reconcile_payments'
  assert.ok(OrderDetailActions({ order: unpaid }))
  assert.equal(OrderDetailActions({ order: pending }), null)
  h.access.error = { status: 403 }
  assert.equal(OrderDetailActions({ order: unpaid }), null)
  assert.ok(logic.paymentRelatedRead('/api/admin/inventory/stock?page=1'))
  assert.ok(logic.paymentRelatedRead('/api/catalog/products?category=rings'))
})

test('private note is trimmed and bounded', () => {
  assert.equal(decisionNoteSchema.parse({ note: '  OK  ' }).note, 'OK')
  for (const note of [' ', 'x'.repeat(1001)]) assert.equal(decisionNoteSchema.safeParse({ note }).success, false)
  assert.ok(decisionNoteSchema.safeParse({ note: 'x'.repeat(1000) }).success)
})

for (const decision of ['accepted', 'declined']) {
  test(decision + ' writes the whole order once, keeps the server message and refreshes the order', async () => {
    const h = detailUi()
    const { OrderDecisionDialog } = h.load('components/admin/orders/order-decision.tsx')
    const note = 'Staff decision'
    const acceptance = { decision, note, id: 'record', actor_id: 'staff', created_at: order.created_at }
    h.ui.openDialog(order.id, decision)
    const execute = h.request.execute
    h.request.execute = async (...args) => ({
      ...await execute(...args), data: { ...pending, acceptance_status: decision, acceptance },
    })
    if (decision === 'declined') h.failRefresh()
    const tree = OrderDecisionDialog({ order: pending, decision })
    await find(tree, 'form').props.onSubmit({ note })
    assert.deepEqual(h.writes, [['post', '/admin/orders/' + order.id + '/acceptance', { decision, note }]])
    assert.deepEqual(h.calls[0][1].data.acceptance, acceptance)
    assert.equal(h.ui.dialog, null)
    assert.deepEqual(h.toasts[0], ['Saved.', 'success'])
    if (decision === 'declined') assert.equal(h.toasts[1][1], 'warning')
    const { OrderDetailProgress } = h.load('components/admin/orders/order-detail-progress.tsx')
    const summary = OrderDetailProgress({ order: h.calls[0][1].data })
    assert.ok(JSON.stringify(summary).includes(note))
    assert.equal(Boolean(find(summary, 'ol')), decision === 'accepted')
  })
}

test('conflict rechecks the order, keeps the draft and focuses the server field error', async () => {
  const h = detailUi()
  const { ApiError } = h.load('lib/api/client.ts')
  const { OrderDecisionDialog } = h.load('components/admin/orders/order-decision.tsx')
  h.ui.openDialog(order.id, 'accepted')
  h.fail(new ApiError({ status: 409, code: 'ACCEPTANCE_CONFLICT', message: 'Changed.', fieldErrors: { 'body.note': ['Check note.'] } }))
  const tree = OrderDecisionDialog({ order: pending, decision: 'accepted' })
  await find(tree, 'form').props.onSubmit({ note: 'Draft' })
  assert.equal(h.ui.dialog.action, 'accepted')
  assert.deepEqual(h.fields[0], ['note', { type: 'server', message: 'Check note.' }, { shouldFocus: true }])
  assert.equal(h.calls[0][0], logic.adminOrderKey(order.id))
  assert.deepEqual(h.toasts[0], ['Changed.', 'failure'])
})

test('saved selling rate, rounding and codes survive parsing without recalculation or cost disclosure', () => {
  const price_breakdown = { currency: 'NGN', karat: '18k', weight_grams: '1.5', selling_rate_per_gram: '100000.10',
    gold_amount: '150000.15', rounding_adjustment: '-0.15', total: 150000, making_charge: '0',
    retail_fixed: '0', retail_per_gram_amount: '0', retail_percentage_amount: '0', supplier_cost: 'private' }
  const item = { product_id: 'one', name: 'Ring', slug: 'ring', size: null, color: null, karat: '18k', quantity: 2,
    price_breakdown, sku: '0210-RG-0001', variant_sku: 'RG-A', availability_mode: 'supplier',
    unit_price: '150000', line_total: '300000' }
  const saved = adminOrderSchema.parse({ ...order, items: [item] })
  const { OrderDetailItems } = sourceLoader({ './order-item-image': { OrderItemImage: 'Image' } })('components/admin/orders/order-detail-items.tsx')
  const text = JSON.stringify(OrderDetailItems({ order: saved }))
  for (const label of ['0210-RG-0001', 'RG-A', 'Supplier order', '₦100,000.10', '₦0.15', '₦300,000.00']) assert.ok(text.includes(label))
  assert.equal(text.includes('private'), false)
})
