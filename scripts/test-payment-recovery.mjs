import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const order = { id: 'known', checkout_type: 'guest', status: 'awaiting_payment', payment_attempts: [] }
const options = { orderId: order.id, checkoutType: order.checkout_type }

function harness() {
  const mutations = [], calls = []
  const read = {
    data: { data: order },
    mutate: async (...args) => { mutations.push(args); return read.data },
  }
  const write = {
    execute: async (...args) => { calls.push(args); return write.response },
    clearError: () => { write.error = undefined },
  }
  const load = sourceLoader({
    react: {
      useRef: value => ({ current: value }), useEffect: () => {},
      useState: value => [value, () => {}], useCallback: callback => callback,
    },
    '@/hooks/use-commerce-endpoint': { useCheckoutOrder: () => read },
    '@/hooks/use-api-request': { useApiRequest: () => write },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast() {} }) },
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    './payment-status-details': { PaymentStatusDetails: 'Details' },
    './payment-status-actions': { PaymentStatusActions: 'Actions' },
    './verified-order-effects': { VerifiedOrderEffects: 'Effects' },
    './payment-status-loading': { PaymentStatusLoading: 'Loading' },
  })
  const { PaymentStatus } = load('components/orders/payment-status.tsx')
  const props = type => findAll(PaymentStatus(options), node => node.type === type)[0]?.props
  return { props, calls, mutations, read, write }
}

test('manual refresh without a session reads the owned order only', async () => {
  const h = harness()
  h.props('Actions').onCheck()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(h.mutations, [[]])
  assert.equal(h.calls.length, 0)
})

test('wrong identity and access errors hide cached payment details and block purchase effects', () => {
  const h = harness()
  for (const patch of [{ id: 'other' }, { checkout_type: 'signed_in' }]) {
    h.read.data = { data: { ...order, status: 'paid', ...patch } }
    assert.equal(h.props('Effects'), undefined)
    assert.equal(h.props('Details'), undefined)
  }
  h.read.data = { data: { ...order, status: 'paid' } }
  for (const status of [401, 403, 404]) {
    h.read.error = { status, message: 'Access denied.' }
    assert.equal(h.props('Effects'), undefined)
    assert.equal(h.props('Feedback').message, 'Access denied.')
  }
  h.read.error = { status: 503 }
  assert.equal(h.props('Details').order.status, 'paid')
})

test('a malformed successful verification cannot mark an order paid or enter the cache', async () => {
  const h = harness()
  h.read.data = { data: { ...order, payment_attempts: [{ checkout_id: 'known-session' }] } }
  h.write.response = { success: true, data: { ...order, status: 'paid' } }
  h.props('Actions').onCheck()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(h.calls, [['post', '/orders/known/payment-verification?checkout_type=guest']])
  assert.equal(h.mutations.length, 0)
  assert.equal(h.props('Effects').order.status, 'awaiting_payment')
  assert.match(h.props('Feedback').message, /confirm/)
})

test('only confirmed orders clear purchased items and trigger one purchase event', () => {
  const events = [], removed = []
  const load = sourceLoader({
    react: { useEffect: callback => callback() },
    '@/stores/hooks/use-cart': { useCart: () => ({
      hasCompletedOrder: id => removed.includes(id),
      removePurchasedItems: id => removed.push(id),
    }) },
    '@/lib/commerce/recovery': { clearCheckoutRecovery() {} },
    '@/lib/analytics/events': { trackEcommerce: (...args) => events.push(args) },
  })
  const { VerifiedOrderEffects } = load('components/orders/verified-order-effects.tsx')
  for (const status of ['awaiting_payment', 'payment_review', 'expired', 'cancelled', 'paid', 'paid']) {
    VerifiedOrderEffects({ order: { ...order, status, items: [], total: '100.00' } })
  }
  assert.deepEqual(removed, ['known'])
  assert.equal(events.length, 1)
  assert.equal(events[0][0], 'purchase')
  assert.deepEqual(events[0][5], { transaction_id: 'known', checkout_type: 'guest' })
})
