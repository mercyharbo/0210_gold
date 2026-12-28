import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { detailUi } from './helpers/admin-detail-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'

const load = sourceLoader()
const { refundSchema, refundAction, recoverySchema } = load('lib/validations/admin-refund.ts')
const { canOpenAdminPage } = load('lib/admin/page-access.ts')
const path = '/admin/orders/' + order.id + '/refund'
const endpoint = '/api/admin/refunds/' + order.id
const attempt = '00000000-0000-4000-8000-000000000002'
const declined = { ...order, acceptance_status: 'declined', refund_status: 'requested', refund_required: true }
const refund = { order_id: order.id, status: 'requested', amount: order.total, currency: 'NGN', updated_at: order.created_at }
const processing = { ...refund, status: 'processing', attempt_id: attempt, provider_id: 'rfnd_test' }
const find = (tree, type) => findAll(tree, node => node.type === type)[0]

test('refund link and route require refund and order permissions and stay outside analytics', () => {
  const h = detailUi()
  const { OrderDetailActions } = h.load('components/admin/orders/order-detail-actions.tsx')
  const access = { role: 'admin', permissions: ['orders.view', 'orders.manage_delivery'] }
  h.access.data.data = access
  assert.equal(canOpenAdminPage(access, path), false)
  assert.equal(OrderDetailActions({ order: declined }), null)
  access.permissions[1] = 'orders.manage_refunds'
  assert.ok(canOpenAdminPage(access, path))
  assert.equal(find(OrderDetailActions({ order: declined }), 'Link').props.href, path)
  assert.equal(OrderDetailActions({ order }), null)
  access.permissions.shift()
  assert.equal(canOpenAdminPage(access, path), false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(path), null)
})

test('reject malformed provider and refund records and block mismatched orders', () => {
  for (const input of ['rfnd_', 'other', 'rfnd_a/b', 'rfnd_' + 'a'.repeat(196)]) {
    assert.equal(recoverySchema.safeParse({ provider_id: input }).success, false)
  }
  assert.equal(recoverySchema.parse({ provider_id: ' rfnd_test ' }).provider_id, 'rfnd_test')
  for (const change of [{ amount: '0' }, { currency: 'USD' }, { status: 'sent' }, { attempt_id: 'bad' }]) {
    assert.equal(refundSchema.safeParse({ ...refund, ...change }).success, false)
  }
  for (const change of [{ id: attempt }, { acceptance_status: 'accepted' }, { total: '1' }, { fulfilment_status: 'processing' },
    { status: 'payment_review' }, { refund_status: 'confirmed' }]) {
    assert.equal(refundAction({ ...declined, ...change }, refund), null)
  }
})

test('only verified failures with a local attempt allow retry, manual and confirmed cases stay read-only', () => {
  const action = (status, fields = {}) => refundAction({ ...declined, refund_status: status }, { ...refund, status, ...fields })
  assert.equal(action('requested'), 'submit')
  for (const status of ['review', 'processing', 'submitting']) {
    assert.equal(action(status), null)
    assert.equal(action(status, { attempt_id: attempt }), 'recover')
    assert.equal(action(status, { attempt_id: attempt, provider_id: 'rfnd_1' }), 'verify')
  }
  assert.equal(action('failed'), null)
  assert.equal(action('failed', { attempt_id: attempt }), 'retry')
  for (const status of ['requested', 'manual', 'confirmed']) assert.equal(action(status, { attempt_id: attempt }), null)
})

function harness(record, response = processing) {
  const writes = [], toasts = [], refreshed = [], fields = [], state = []
  let cursor = 0
  const ui = sourceLoader({
    react: { useState: initial => {
      const i = cursor++
      return [state[i] ?? initial, value => { state[i] = value }]
    } },
    'react-hook-form': { useForm: () => ({
      formState: { errors: {} }, register: () => ({}), handleSubmit: fn => fn, setError: (...args) => fields.push(args),
    }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      writes.push(args)
      if (response instanceof Error) throw response
      return { data: response, message: 'Server response.' }
    } }) },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'Confirm' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/field': { Field: 'Field', FieldLabel: 'Label' },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
  })
  const { RefundActions } = ui('components/admin/refunds/refund-actions.tsx')
  function render(disabled = false) {
    cursor = 0
    return RefundActions({ order: { ...declined, refund_status: record.status }, refund: record, disabled,
      refresh: async value => { refreshed.push(value) } })
  }
  return { writes, toasts, refreshed, fields, render }
}

test('explicit confirmation submits no amount and retry targets only the failed attempt', async () => {
  for (const entry of [refund, { ...processing, status: 'failed' }]) {
    const h = harness(entry)
    find(h.render(), 'Button').props.onClick()
    assert.equal(h.writes.length, 0)
    find(h.render(true), 'Confirm').props.onConfirm()
    assert.equal(h.writes.length, 0)
    find(h.render(), 'Confirm').props.onConfirm()
    await new Promise(setImmediate)
    assert.deepEqual(h.writes, [['post', endpoint, entry === refund ? {} : { retry_of: attempt }]])
    assert.deepEqual(h.refreshed, [processing])
    assert.deepEqual(h.toasts[0], ['Server response.', 'success'])
  }
})

test('saved and recovered provider IDs use reconciliation only', async () => {
  const h = harness(processing)
  find(h.render(), 'Button').props.onClick()
  await new Promise(setImmediate)
  assert.deepEqual(h.writes, [['post', endpoint + '/reconcile', {}]])
  const recovery = harness({ ...processing, provider_id: null })
  await find(recovery.render(), 'form').props.onSubmit({ provider_id: 'rfnd_test' })
  assert.deepEqual(recovery.writes, [['post', endpoint + '/reconcile', { provider_id: 'rfnd_test' }]])
})

test('uncertain results re-read the case without resubmission or caching mismatched data', async () => {
  for (const response of [new Error('Offline'), { ...processing, order_id: attempt }]) {
    const h = harness(refund, response)
    find(h.render(), 'Button').props.onClick()
    find(h.render(), 'Confirm').props.onConfirm()
    await new Promise(setImmediate)
    assert.equal(h.writes.length, 1)
    assert.deepEqual(h.refreshed, [undefined])
    assert.notEqual(h.toasts[0][1], 'success')
  }
})

test('reconciliation never caches a different provider reference or attempt', async () => {
  for (const change of [{ provider_id: 'rfnd_other' }, { attempt_id: order.id }]) {
    const h = harness(processing, { ...processing, ...change })
    find(h.render(), 'Button').props.onClick()
    await new Promise(setImmediate)
    assert.deepEqual(h.refreshed, [undefined])
    assert.equal(h.toasts[0][1], 'warning')
  }
})

test('case view gates reads and actions and hides cached information after revoked access', () => {
  const keys = []
  const orderRead = { data: { data: declined } }
  const caseRead = { data: { data: refund } }
  const ui = sourceLoader({
    'next/link': { default: 'Link' },
    swr: { useSWRConfig: () => ({}) },
    '@/components/admin/orders/order-detail-loading': { OrderDetailLoading: 'Loading' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/button': { Button: 'Button' },
    '@/hooks/use-admin-endpoint': {
      useAdminOrder: () => orderRead,
      useAdminRefund: id => { keys.push(id); return caseRead },
    },
    './refund-history': { RefundHistory: 'History' },
    './refund-actions': { RefundActions: 'Actions' },
  })
  const { OrderRefund } = ui('components/admin/refunds/order-refund.tsx')
  const render = () => OrderRefund({ orderId: order.id })
  assert.equal(find(render(), 'Actions').props.disabled, false)
  assert.equal(keys[0], order.id)
  caseRead.error = { status: 503, message: 'Unavailable' }
  assert.equal(find(render(), 'Actions').props.disabled, true)
  caseRead.error.status = 403
  assert.equal(render().type, 'Feedback')
  caseRead.error = undefined
  caseRead.data.data = processing
  assert.equal(find(render(), 'Actions'), undefined)
  orderRead.data.data = order
  assert.equal(find(render(), 'History'), undefined)
  assert.equal(keys.at(-1), null)
})

test('history shows the decline reason and refund transitions without unrelated audit events', () => {
  const { RefundHistory } = load('components/admin/refunds/refund-history.tsx')
  const decision = { decision: 'declined', note: 'Unavailable', actor_id: 'staff', created_at: order.created_at }
  const audit = ['payment_received', 'refund_processing', 'refund_confirmed'].map(kind => ({
    id: kind, kind, actor_id: kind, created_at: order.created_at,
  }))
  const text = JSON.stringify(RefundHistory({ order: { ...declined, acceptance: decision, audit } }))
  assert.match(text, /Unavailable/)
  assert.match(text, /Processing/)
  assert.match(text, /Confirmed/)
  assert.doesNotMatch(text, /payment_received/)
})
