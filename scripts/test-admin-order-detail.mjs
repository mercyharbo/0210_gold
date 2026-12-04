import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'
import { detailUi } from './helpers/admin-detail-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]
const logic = sourceLoader()('lib/commerce/admin-order-detail.ts')

test('only paid orders have the next forward delivery action; reconciliation needs latest known session', () => {
  for (const status of ['awaiting_payment', 'payment_review', 'cancelled', 'expired']) {
    assert.equal(logic.nextOrderStep({ ...order, status }), null)
  }
  for (const [current, next] of [['unfulfilled', 'processing'], ['processing', 'shipped'], ['shipped', 'delivered']]) {
    assert.equal(logic.nextOrderStep({ ...order, fulfilment_status: current }).status, next)
  }
  assert.equal(logic.nextOrderStep({ ...order, fulfilment_status: 'delivered' }), null)
  const attempt = { id: 'attempt', checkout_id: 'session', status: 'pending' }
  assert.equal(logic.checkablePayment({ ...order, payment_attempts: [attempt] }), null)
  assert.equal(logic.checkablePayment({ ...order, status: 'awaiting_payment', payment_attempts: [attempt] }), attempt)
  assert.equal(logic.checkablePayment({ ...order, status: 'awaiting_payment', payment_attempts: [attempt, { ...attempt, checkout_id: null }] }), null)
  assert.equal(logic.checkablePayment({ ...order, status: 'payment_review', payment_attempts: [{ ...attempt, status: 'failed' }] }), null)
})

test('detail loading, errors, missing references and background reads preserve the right content', () => {
  const h = detailUi(), { AdminOrderDetail } = h.load('components/admin/orders/admin-order-detail.tsx')
  h.read.data = undefined
  h.read.isLoading = true
  assert.equal(AdminOrderDetail({ orderId: order.id }).type, 'Loading')
  h.read.isLoading = false
  h.read.data = { data: order }
  h.read.isValidating = true
  assert.ok(find(AdminOrderDetail({ orderId: order.id }), 'Items'))
  h.read.error = { status: 503, message: 'Read failed.' }
  assert.ok(find(AdminOrderDetail({ orderId: order.id }), 'Items'))
  for (const status of [401, 403, 404]) {
    h.read.error.status = status
    assert.equal(find(AdminOrderDetail({ orderId: order.id }), 'Items'), undefined)
  }
})

test('confirmed preparation writes visibly, populates details and invalidates list/overview only', async () => {
  const h = detailUi()
  const { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  h.ui.openDialog(order.id, 'processing')
  find(OrderDetailActions({ order }), 'ConfirmDialog').props.onConfirm()
  await new Promise(setImmediate)
  assert.deepEqual(h.writes[0], ['post', `/admin/orders/${order.id}/fulfilment-transitions`, { status: 'processing' }])
  assert.equal(h.ui.dialog, null)
  assert.equal(h.calls[0][0], `/api/admin/orders/${order.id}`)
  assert.equal(h.calls[0][1].data.fulfilment_status, 'processing')
  assert.equal(h.calls[0][2], false)
  assert.equal(h.calls[1][0]('/api/admin/orders?page=2'), true)
  assert.equal(h.calls[1][0]('/api/admin/overview?period=30d'), true)
  assert.equal(h.calls[1][0]('/api/account/profile'), false)
  assert.equal(h.calls[1][0](`/api/admin/orders/${order.id}`), false)
  assert.deepEqual(h.toasts[0], ['Saved.', 'success'])
  h.request.loading = true
  find(OrderDetailActions({ order }), 'ConfirmDialog').props.onConfirm()
  await new Promise(setImmediate)
  assert.equal(h.writes.length, 1)
})

test('conflicts preserve dispatch drafts, focus the first field and revalidate current order', async () => {
  const h = detailUi(), { ApiError } = h.load('lib/api/client.ts')
  const { OrderDispatchDialog } = h.load('components/admin/orders/order-dispatch-dialog.tsx')
  h.ui.openDialog(order.id, 'shipped')
  h.fail(new ApiError({ message: 'Tracking changed.', status: 409, code: 'TRACKING_CONFLICT', fieldErrors: { carrier: ['Check carrier.'], tracking_reference: ['Check tracking.'] } }))
  const tree = OrderDispatchDialog({ order: { ...order, fulfilment_status: 'processing' } })
  await find(tree, 'form').props.onSubmit({ carrier: 'Courier', tracking_reference: 'TRACK-1' })
  assert.equal(h.ui.dialog.action, 'shipped')
  assert.equal(h.calls.includes('reset'), false)
  assert.equal(h.fields[0][2].shouldFocus, true)
  assert.equal(h.fields[1][2].shouldFocus, false)
  assert.equal(h.calls[0][0], `/api/admin/orders/${order.id}`)
  assert.equal(h.toasts[0][0], 'Tracking changed.')
})

test('dispatch validates required fields and exact limits without monetary calculations', () => {
  const { adminDispatchSchema } = sourceLoader()('lib/validations/admin-dispatch.ts')
  for (const values of [{ carrier: '', tracking_reference: 'T' }, { carrier: 'C', tracking_reference: '' },
    { carrier: 'x'.repeat(101), tracking_reference: 'T' }, { carrier: 'C', tracking_reference: 'x'.repeat(201) }]) {
    assert.equal(adminDispatchSchema.safeParse(values).success, false)
  }
  assert.equal(adminDispatchSchema.safeParse({ carrier: 'x'.repeat(100), tracking_reference: 'x'.repeat(200) }).success, true)
})

test('a saved action with failed revalidation reports success separately from refresh failure', async () => {
  const h = detailUi(), { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  h.failRefresh()
  h.ui.openDialog(order.id, 'processing')
  find(OrderDetailActions({ order }), 'ConfirmDialog').props.onConfirm()
  await new Promise(setImmediate)
  assert.equal(h.writes.length, 1)
  assert.equal(h.ui.dialog, null)
  assert.equal(h.toasts[0][1], 'success')
  assert.equal(h.toasts[1][1], 'warning')
  assert.match(h.toasts[1][0], /action succeeded/)
})

test('payment check uses only the latest known attempt and never supplies a financial status', async () => {
  const h = detailUi(), { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  const pending = { ...order, status: 'awaiting_payment', payment_attempts: [{ id: 'latest', status: 'pending', checkout_id: 'session' }] }
  const tree = OrderDetailActions({ order: pending })
  find(tree, 'Button').props.onClick()
  await new Promise(setImmediate)
  assert.deepEqual(h.writes[0], ['post', '/admin/payment-attempts/latest/reconcile'])
  assert.equal(findAll(tree, (node) => node.type === 'Button').length, 1)
})

test('dispatch success resets only after save and keeps carrier/reference in its visible payload', async () => {
  const h = detailUi(), { OrderDispatchDialog } = h.load('components/admin/orders/order-dispatch-dialog.tsx')
  h.ui.openDialog(order.id, 'shipped')
  const tree = OrderDispatchDialog({ order: { ...order, fulfilment_status: 'processing' } })
  await find(tree, 'form').props.onSubmit({ carrier: 'Courier', tracking_reference: 'T-1' })
  assert.deepEqual(h.writes[0][2], { status: 'shipped', carrier: 'Courier', tracking_reference: 'T-1' })
  assert.equal(h.calls[0], 'reset')
  assert.equal(h.ui.dialog, null)
  assert.equal(h.toasts[0][1], 'success')
})

test('presentation displays saved items, totals, delivery history and actor IDs without unsupported controls', () => {
  const load = sourceLoader({
    './order-item-image': { OrderItemImage: 'Thumbnail' },
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
    '@/components/auth/account-menu-identity': { AccountAvatar: 'Avatar' },
  })
  const saved = { ...order, fulfilment_status: 'shipped', carrier: 'Recorded carrier', tracking_reference: 'Recorded tracking',
    items: [{ product_id: 'product', name: 'Snapshot necklace', quantity: 3, karat: '18k', size: null, color: 'Gold', unit_price: '7.01', line_total: '21.03' }],
    fulfilment_history: [{ status: 'shipped', actor_id: 'opaque-admin-id', created_at: order.created_at, carrier: 'Recorded carrier', tracking_reference: 'Recorded tracking' }],
    audit: [{ id: 'audit', kind: 'payment_received', amount: '150.01', currency: 'NGN', actor_id: null, charge_id: 'charge', created_at: order.created_at }] }
  const trees = ['Items', 'Payment', 'History', 'Customer', 'Progress'].map((name) =>
    load(`components/admin/orders/order-detail-${name.toLowerCase()}.tsx`)[`OrderDetail${name}`]({ order: saved }))
  const text = JSON.stringify(trees)
  for (const value of ['Snapshot necklace', '₦7.01', '₦21.03', '₦100.01', '₦50.00', '₦150.01', 'opaque-admin-id',
    'Recorded carrier', 'Recorded tracking', 'fixture@example.test', '12 Example Road']) assert.ok(text.includes(value), value)
  for (const tree of trees) assert.equal(findAll(tree, (node) => ['Button', 'button', 'iframe', 'img'].includes(node.type)).length, 0)
})
