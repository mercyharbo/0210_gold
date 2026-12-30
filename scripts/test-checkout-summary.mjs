import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const bag = [{ product: { id: 'product-id' }, quantity: 2 }]
const pricedBag = {
  items: [{ product_id: 'product-id', name: 'Ring', slug: 'ring', size: null, color: null, karat: null,
    quantity: 2, unit_price: '600.00', line_total: '1200.00' }],
  subtotal: '1200.00', currency: 'NGN', delivery: null, total: null,
}

function mount(items = bag, isHydrated = true) {
  const effects = []
  const requests = []
  const request = {
    response: null, loading: false, error: null,
    execute: async (...args) => { requests.push(args) },
  }
  let refIndex = 0
  const refs = []
  const load = sourceLoader({
    react: {
      useMemo: (read) => read(),
      useCallback: (handler) => handler,
      useEffect: (effect) => effects.push(effect),
      useRef: (value) => refs[refIndex++] ||= { current: value },
    },
    '@/components/cart/order-summary': { OrderSummary: () => null },
    '@/components/ui/api-feedback': { ApiFeedback: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-cart': { useCart: () => ({ items, isHydrated }) },
  })
  const { CheckoutSummary } = load('components/checkout/checkout-summary.tsx')
  return {
    request, effects, requests,
    render: (quote) => {
      refIndex = 0
      return CheckoutSummary({ quote, isReviewing: false, children: 'review controls' })
    },
  }
}

test('hydrated checkout automatically requests server pricing without shipping or browser amounts', async () => {
  const summary = mount()
  assert.equal(summary.render().props.isLoading, true)
  summary.effects[0]()
  await Promise.resolve()
  assert.deepEqual(summary.requests, [['post', '/cart/quote', {
    items: [{ product_id: 'product-id', quantity: 2, size: null, color: null, karat: null }],
  }]])
  summary.effects[0]()
  assert.equal(summary.requests.length, 1)
  summary.request.response = { data: pricedBag }
  assert.equal(summary.render().props.pricing, pricedBag)
})

test('empty and unhydrated bags make no pricing request', () => {
  for (const summary of [mount([]), mount(bag, false)]) {
    summary.render()
    summary.effects[0]()
    assert.equal(summary.requests.length, 0)
  }
})

test('errors hide failed bag prices and valid reviewed quotes supply authoritative totals', () => {
  const summary = mount()
  summary.request.response = { data: pricedBag }
  summary.request.error = { message: 'Insufficient stock.' }
  assert.equal(summary.render().props.pricing, undefined)
  const reviewed = { ...pricedBag, delivery: '300.00', total: '1500.00' }
  assert.equal(summary.render(reviewed).props.pricing, reviewed)
})

test('failed initial requests expose server feedback and retry without an automatic request loop', async () => {
  const summary = mount()
  summary.request.execute = async (...args) => {
    summary.requests.push(args)
    summary.request.error = { message: 'This product is no longer available.' }
    throw Error('server rejected')
  }
  summary.render()
  summary.effects[0]()
  await Promise.resolve()
  const view = summary.render()
  const feedback = view.props.children[0]
  assert.equal(feedback.props.message, 'This product is no longer available.')
  summary.effects[1]()
  assert.equal(summary.requests.length, 1)
  feedback.props.onRetry()
  await Promise.resolve()
  assert.equal(summary.requests.length, 2)
})

test('new bag instances cannot display an earlier bag response and keep manual final review', () => {
  const earlier = mount()
  const later = mount([{ product: { id: 'changed-product' }, quantity: 1 }])
  earlier.request.response = { data: pricedBag }
  assert.equal(later.render().props.pricing, undefined)
  const checkout = fs.readFileSync('components/checkout/checkout-details-form.tsx', 'utf8')
  assert.match(checkout, /CheckoutSummary\s+key=\{draft.cartSignature\}/)
  assert.match(checkout, /reviewedQuote\(quoted, quotedInput, inputKey, expiredId\)/)
  assert.match(checkout, /CheckoutPayment\s+quote=\{quote\}/)
})
