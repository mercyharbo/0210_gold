import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const product = { id: 'p', name: 'Ring', slug: 'ring', imageSrc: '', imageAlt: 'Ring', category: 'Gold' }
const item = {
  product, selectedKarat: '9k', selectedGoldOptionId: 'g', selectedRangeWeight: 1.125,
  quantity: 2, reviewedUnitPrice: '100',
}
const line = {
  product_id: 'p', name: 'Ring', slug: 'ring', gold_option_id: 'g', weight_grams: '1.125',
  size: null, color: null, karat: '9k', quantity: 2, unit_price: '110.00', line_total: '220.00',
}
const quote = { items: [line], subtotal: '220.00', currency: 'NGN', delivery: null, total: null }
const load = sourceLoader()
const { quoteMatches, priceChanged, reviewPrices, rowMessage } = load('lib/commerce/cart-review.ts')
const { cartLines } = load('lib/commerce/cart.ts')

test('only a complete quote for the current quantities and selections can unlock checkout', () => {
  assert.equal(quoteMatches([item], quote), true)
  for (const patch of [
    { quantity: 1 }, { weight_grams: '1.12' }, { variant_id: 'another' },
    { gold_option_id: 'other' }, { karat: '10k' }, { unit_price: '0.00' }, { line_total: 'NaN' },
  ]) assert.equal(quoteMatches([item], { ...quote, items: [{ ...line, ...patch }] }), false)
  assert.equal(quoteMatches([item], { ...quote, items: [] }), false)
  assert.equal(quoteMatches([item], { ...quote, currency: 'USD' }), false)
  assert.equal(quoteMatches([item], { ...quote, subtotal: undefined }), false)
  const other = { ...item, selectedRangeWeight: 2.25 }
  assert.equal(quoteMatches([item, other], { ...quote, items: [line, line] }), false)
  assert.equal(quoteMatches([item, other], { ...quote, items: [{ ...line, weight_grams: '2.250' }, line] }), true)
})

test('prior unit prices are comparison-only, survive edits and require review on increases and decreases', () => {
  const original = cartLines([item])
  assert.equal(priceChanged(item, { ...line, unit_price: '100.00' }), false)
  assert.equal(priceChanged(item, line), true)
  const [unchanged] = reviewPrices([item], [line], false)
  assert.equal(unchanged.reviewedUnitPrice, '100')
  const [accepted] = reviewPrices([item], [line], true)
  assert.equal(priceChanged(accepted, line), false)
  assert.equal(priceChanged(accepted, { ...line, unit_price: '90.00' }), true)
  assert.deepEqual(cartLines([accepted]), original)
  assert.doesNotMatch(JSON.stringify(original), /price|amount|reviewed/i)
  const [legacy] = reviewPrices([{ ...item, reviewedUnitPrice: undefined }], [line], false)
  assert.equal(legacy.reviewedUnitPrice, line.unit_price)
  assert.equal(reviewPrices([item], [{ ...line, quantity: 1 }], true)[0], item)
})

test('field errors use complete row indices including shared stock conflicts', () => {
  const fields = { 'items.1.quantity': ['Reduce quantity'], 'items.10.product_id': ['Unavailable'] }
  assert.equal(rowMessage(fields, 1), 'Reduce quantity')
  assert.equal(rowMessage(fields, 10), 'Unavailable')
  assert.equal(rowMessage(fields, 0), '')
})

test('bag retains the reviewed amount after hydration and only updates the matching selection', () => {
  const savedValues = new Map()
  globalThis.localStorage = {
    getItem: key => savedValues.get(key) ?? null,
    setItem: (key, value) => savedValues.set(key, value),
  }
  globalThis.window = { localStorage: globalThis.localStorage }
  const { useCartStore } = load('stores/hooks/use-cart.ts')
  const cart = useCartStore.getState()
  cart.clearCart()
  cart.addItem(product, 2, undefined, undefined, '9k', 'g', '1.125', 1.125, undefined, '100')
  cart.addItem(product, 1, undefined, undefined, '9k', 'g', '2.25', 2.25, undefined, '125')
  cart.reviewBagPrices([line], true)
  cart.updateQuantity('p', 3, undefined, undefined, '9k', 'g', 1.125)
  const restored = sourceLoader()('stores/hooks/use-cart.ts')
  delete globalThis.window
  delete globalThis.localStorage
  const saved = restored.useCartStore.getState().items
  assert.deepEqual(saved.map(row => row.reviewedUnitPrice), ['110.00', '125'])
  assert.deepEqual(saved.map(row => row.quantity), [3, 1])
})

test('checkout link is absent while pending, blocked or waiting for price review', () => {
  const ui = sourceLoader({
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/ui/button': { Button: 'Button' },
  })
  const { OrderSummary } = ui('components/cart/order-summary.tsx')
  const summary = props => OrderSummary({ context: 'cart', ...props })
  const links = props => findAll(summary(props), node => node.props?.href === '/checkout')
  assert.equal(links({}).length, 0)
  assert.equal(links({ pricing: quote, isLoading: true }).length, 0)
  let accepted = false
  const props = { pricing: quote, onAcceptPrices: () => { accepted = true } }
  assert.equal(links(props).length, 0)
  findAll(summary(props), node => node.props?.children === 'Accept updated prices')[0].props.onClick()
  assert.equal(accepted, true)
  assert.equal(links({ pricing: quote }).length, 1)
})

test('old prices and row errors disappear immediately when the bag changes during a request', () => {
  let items = [item], key = ''
  const attempted = { current: '' }, effects = [], requests = []
  const request = {
    loading: false, error: null, response: null,
    execute: async (...args) => { requests.push(args) },
  }
  const ui = sourceLoader({
    react: {
      useMemo: fn => fn(), useCallback: fn => fn, useEffect: fn => effects.push(fn),
      useRef: () => attempted, useState: () => [key, next => { key = next }],
    },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/lib/analytics/events': { trackEcommerce: () => {} },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-cart': { useCart: () => ({
      items, isHydrated: true, totalItems: items.length,
      reviewBagPrices: (lines, accept) => { items = reviewPrices(items, lines, accept) },
    }) },
    './cart-product-row': { CartProductRow: 'Row' },
    './order-summary': { OrderSummary: 'Summary' },
    './cart-loading': { CartLoading: 'Loading' },
    'lucide-react': { ShoppingBag: 'Icon' },
  })
  const { CartContent } = ui('components/cart/cart-content.tsx')
  function render() {
    effects.length = 0
    const tree = CartContent()
    effects[0]()
    return {
      summary: findAll(tree, node => node.type === 'Summary')[0].props,
      row: findAll(tree, node => node.type === 'Row')[0].props,
    }
  }
  assert.equal(render().summary.isLoading, true)
  request.response = { data: quote }
  render().summary.onAcceptPrices()
  assert.equal(render().summary.onAcceptPrices, undefined)
  assert.equal(requests.length, 1)
  request.loading = true
  items = [{ ...item, quantity: 3 }]
  assert.equal(render().summary.pricing, undefined)
  request.loading = false
  request.error = { message: 'Unavailable', fieldErrors: { 'items.0.quantity': ['Old error'] } }
  assert.equal(render().row.fieldError, '')
  assert.equal(requests[1][2].items[0].quantity, 3)
  request.error.fieldErrors['items.0.quantity'] = ['Reduce quantity']
  assert.equal(render().row.fieldError, 'Reduce quantity')
})
