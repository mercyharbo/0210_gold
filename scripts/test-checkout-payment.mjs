import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

function hooks() {
  const values = [], refs = [], effects = []
  let valueIndex = 0, refIndex = 0
  return {
    effects,
    reset: () => { valueIndex = 0; refIndex = 0 },
    react: {
      useState: (initial) => {
        const index = valueIndex++
        if (!(index in values)) values[index] = typeof initial === 'function' ? initial() : initial
        return [values[index], (next) => { values[index] = typeof next === 'function' ? next(values[index]) : next }]
      },
      useRef: (initial) => refs[refIndex++] ||= { current: initial },
      useEffect: (effect) => effects.push(effect),
    },
  }
}

const tick = () => new Promise((resolve) => setImmediate(resolve))
const order = { id: 'order', checkout_type: 'guest', status: 'awaiting_payment', items: [], total: '1000.00', payment_attempts: [] }
const quote = { id: 'quote', expires_at: new Date(Date.now() + 300000).toISOString(), checkout_type: 'guest', items: [], total: '1000.00' }

test('one form submission creates one order/attempt, keeps keys and opens the exact returned session', async () => {
  const storage = new Map()
  globalThis.window = { sessionStorage: {
    getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value),
  } }
  const state = hooks(), requests = []
  let resolveOrder
  const orderRequest = { execute: async (...args) => {
    requests.push(args)
    return new Promise((resolve) => { resolveOrder = resolve })
  } }
  const paymentRequest = { execute: async (...args) => {
    requests.push(args)
    return { data: { id: 'attempt', status: 'pending', checkout_url: 'https://sandbox-checkout.bachs.io/c/existing' } }
  } }
  let requestIndex = 0
  let loadedOrder
  const load = sourceLoader({
    react: state.react,
    swr: { useSWRConfig: () => ({ mutate: async () => {} }) },
    '@/hooks/use-api-request': { useApiRequest: () => requestIndex++ % 2 ? paymentRequest : orderRequest },
    '@/hooks/use-commerce-endpoint': { useCheckoutOrder: () => ({ data: loadedOrder ? { data: loadedOrder } : undefined }), checkoutOrderKey: (id) => '/api/orders/' + id },
    '@/lib/analytics/events': { trackEcommerce: () => {} },
    './bachs-payment-modal': { BachsPaymentModal: 'payment-modal' },
    './checkout-payment-controls': { CheckoutPaymentControls: 'payment-controls' },
  })
  const { CheckoutPayment } = load('components/checkout/checkout-payment.tsx')
  const props = { quote, cartSignature: 'bag', detailsHash: 'hash', onValidate: async () => true }
  const form = CheckoutPayment(props)
  form.props.onSubmit({ preventDefault() {} })
  await tick()
  form.props.onSubmit({ preventDefault() {} })
  assert.equal(requests.length, 1)
  resolveOrder({ data: order })
  await tick()
  assert.equal(requests.length, 2)
  assert.equal(requests[0][1], '/orders')
  assert.match(requests[1][1], /payment-attempts\?checkout_type=guest/)
  const saved = JSON.parse(storage.get('0210-checkout-recovery'))
  assert.equal(saved.orderKey, requests[0][3].headers['Idempotency-Key'])
  assert.equal(saved.paymentKey, requests[1][3].headers['Idempotency-Key'])
  state.reset()
  const modal = CheckoutPayment(props).props.children
  assert.equal(modal.props.session.checkoutUrl, 'https://sandbox-checkout.bachs.io/c/existing')
  assert.equal(modal.props.session.orderId, order.id)
  modal.props.onClosed()
  loadedOrder = { ...order, payment_attempts: [{ id: 'attempt', status: 'pending', checkout_url: 'https://sandbox-checkout.bachs.io/c/existing' }] }
  state.reset()
  const resumed = CheckoutPayment({ ...props, quote: undefined, disabled: true })
  assert.equal(resumed.props.children.props.disabled, false, 'an unchanged accepted order can resume after quote expiry')
  state.reset()
  const changed = CheckoutPayment({ ...props, detailsHash: 'changed-address' })
  assert.equal(changed.props.children.props.disabled, true, 'changed details cannot pay an older order silently')
  assert.equal(requests.length, 2)
})

test('modal closure preserves checkout; completion verifies the known order, ignoring browser status/data', async () => {
  const state = hooks(), requests = [], destinations = []
  let eventHandler
  globalThis.window = { setTimeout: () => 1, clearTimeout: () => {}, Bachs: { Checkout: { close() {} } } }
  const load = sourceLoader({
    react: state.react,
    'next/script': { default: 'script' },
    'next/navigation': { useRouter: () => ({ push: (url) => destinations.push(url) }) },
    '@/components/ui/api-feedback': { ApiFeedback: 'feedback' },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      requests.push(args)
      return { data: { ...order, status: 'awaiting_payment' } }
    } }) },
    '@/lib/commerce/bachs': { openBachsCheckout: async (_, __, handler) => { eventHandler = handler } },
  })
  const { BachsPaymentModal } = load('components/checkout/bachs-payment-modal.tsx')
  let closed = 0
  const view = BachsPaymentModal({ session: {
    checkoutUrl: 'https://sandbox-checkout.bachs.io/c/one', orderId: 'known-order', checkoutType: 'guest',
  }, onClosed: () => { closed++ } })
  state.effects[0]()
  view.props.children[0].props.onReady()
  await tick()
  eventHandler({ type: 'checkout.closed' })
  assert.equal(closed, 1)
  assert.equal(requests.length, 0)
  eventHandler({ type: 'checkout.completed', data: { order_id: 'untrusted', status: 'paid' } })
  eventHandler({ type: 'checkout.completed', data: { status: 'paid' } })
  await tick()
  assert.equal(requests.length, 1)
  assert.equal(requests[0][1], '/orders/known-order/payment-verification?checkout_type=guest')
  assert.deepEqual(destinations, ['/payment-status?order_id=known-order&checkout_type=guest'])
})
