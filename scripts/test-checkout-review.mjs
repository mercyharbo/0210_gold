import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { checkoutQuoteBody } = load('lib/commerce/checkout.ts')
const { validCheckoutQuote, changedSelections } = load('lib/commerce/checkout-review.ts')
const { reviewPrices } = load('lib/commerce/cart-review.ts')
const { paymentState, rejectedCheckout } = load('lib/commerce/checkout-state.ts')
const id = '00000000-0000-4000-8000-000000000001'
const items = [
  { product: { id: 'ring' }, selectedGoldOptionId: id, selectedKarat: '9k', selectedRangeWeight: 1.125,
    reviewedUnitPrice: '80000', quantity: 2 },
  { product: { id: 'band' }, selectedVariantId: 'g', selectedSize: 's', quantity: 1 },
]
const details = {
  email: 'guest@example.invalid', recipient_name: 'Example Recipient', phone: '08012345678',
  address_line_1: '2 Sample Road', state: 'Lagos', local_area: 'Ikeja', locality: '',
}
const body = checkoutQuoteBody(items, details, 'guest')
const quote = {
  id, currency: 'NGN', checkout_type: 'guest', expires_at: new Date(Date.now() + 300000).toISOString(),
  shipping: body.shipping, subtotal: '184000.00', delivery: '0.00', total: '184000.00',
  items: [
    { ...body.items[0], name: 'Ring', slug: 'ring', unit_price: '82000.00', line_total: '164000.00',
      availability_mode: 'supplier', weight_grams: '1.125' },
    { ...body.items[1], name: 'Band', slug: 'band', unit_price: '20000.00', line_total: '20000.00' },
  ],
}

test('guest and signed-in quotes match owner type, Nigerian shipping, variants and fractional weights', () => {
  assert.equal(validCheckoutQuote(quote, body, items), true)
  const account = checkoutQuoteBody(items, details, 'signed_in')
  assert.equal('email' in account, false)
  assert.equal(validCheckoutQuote(quote, account, items), false)
  assert.equal(validCheckoutQuote({ ...quote, checkout_type: 'signed_in' }, account, items), true)
  for (const patch of [
    { expires_at: 'invalid' }, { expires_at: new Date(0).toISOString() }, { currency: 'USD' },
    { id: '' }, { total: '0' }, { delivery: '-1' }, { total: null },
    { shipping: { ...body.shipping, local_area: 'Other' } },
    { items: [quote.items[0]] },
    { items: [quote.items[0], { ...quote.items[1], variant_id: 'other' }] },
    { items: [{ ...quote.items[0], weight_grams: '1.126' }, quote.items[1]] },
  ]) assert.equal(validCheckoutQuote({ ...quote, ...patch }, body, items), false)
})

test('price review uses the latest full quote without sending prices in the next request', () => {
  assert.equal(changedSelections(items, quote).length, 1)
  const reviewed = reviewPrices(items, quote.items, true)
  assert.deepEqual(changedSelections(reviewed, quote), [])
  assert.deepEqual(checkoutQuoteBody(reviewed, details, 'guest'), body)
  assert.doesNotMatch(JSON.stringify(body), /reviewed|unit_price|subtotal|delivery_fee|total/)
})

test('delivery review shows supplier notice, changed selection and accepts only on click', () => {
  const accepted = []
  const ui = sourceLoader({
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/stores/hooks/use-cart': { useCart: () => ({ items, reviewBagPrices: (...args) => accepted.push(args) }) },
  })
  const { CheckoutReview } = ui('components/checkout/checkout-review.tsx')
  const view = CheckoutReview({ quote, accepted: false, busy: false })
  assert.match(JSON.stringify(view), /Ikeja/)
  assert.match(JSON.stringify(view), /confirmation after payment/)
  assert.match(JSON.stringify(view), /82,000.00/)
  assert.equal(accepted.length, 0)
  findAll(view, node => node.type === 'Button')[0].props.onClick()
  assert.deepEqual(accepted, [[quote.items, true]])
  assert.equal(findAll(CheckoutReview({ quote, accepted: true }), node => node.type === 'Button').length, 0)
})

test('recovery blocks mismatched or unread orders and preserves uncertain payment attempts', () => {
  const record = { orderId: 'order', checkoutType: 'guest' }
  const order = { id: 'order', checkout_type: 'guest', status: 'awaiting_payment' }
  const mode = value => paymentState(record, value, false, false, false)
  assert.equal(mode(undefined).blocked, true)
  assert.equal(mode({ ...order, id: 'different' }).blocked, true)
  assert.equal(mode({ ...order, checkout_type: 'signed_in' }).blocked, true)
  assert.equal(mode({ ...order, status: 'paid' }).blocked, true)
  assert.equal(mode(order).blocked, false)
  assert.equal(paymentState({ quoteId: 'old' }, undefined, false, false, false).recoverOnly, true)
  assert.equal(rejectedCheckout('INSUFFICIENT_STOCK'), true)
  assert.equal(rejectedCheckout('SUPPLIER_UNAVAILABLE'), true)
  assert.equal(rejectedCheckout('DEPENDENCY_UNAVAILABLE'), false)
})

for (const checkoutType of ['guest', 'signed_in']) {
  test(checkoutType + ' form rejects a late address quote and requires price acceptance on the current one', async t => {
    const previous = globalThis.window
    const timers = []
    globalThis.window = { setTimeout: (fn, delay) => timers.push({ fn, delay }), clearTimeout: () => {} }
    t.after(() => { globalThis.window = previous })
    const states = [], refs = [], calls = [], effects = [], events = []
    let stateIndex, refIndex, requestIndex, delivery = { ...details }, bag = items, finish
    const requests = [
      { execute: async (method, path, payload) => {
        calls.push([method, path, payload])
        return new Promise(resolve => {
          finish = () => {
            requests[0].response = { data: { ...quote, checkout_type: checkoutType, shipping: payload.shipping } }
            resolve(requests[0].response)
          }
        })
      } },
      { execute: async (method, path) => calls.push([method, path]) },
    ]
    const ui = sourceLoader({
      react: {
        useEffect: fn => effects.push(fn), useMemo: fn => fn(), useCallback: fn => fn,
        useRef: value => refs[refIndex++] ||= { current: value },
        useState: value => {
          const i = stateIndex++
          if (!(i in states)) states[i] = value
          return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next }]
        },
      },
      'react-hook-form': { useFormContext: () => ({ clearErrors() {} }), useWatch: () => delivery },
      '@/components/storefront/navigation-link': { default: 'Link' },
      '@/hooks/use-api-request': { useApiRequest: () => requests[requestIndex++] },
      '@/stores/hooks/use-cart': { useCart: () => ({ items: bag, isHydrated: true }) },
      '@/lib/analytics/events': { trackEcommerce: (...args) => events.push(args) },
      '@/lib/api/client': { ApiError: Error },
      './checkout-payment': { CheckoutPayment: 'Payment' },
      './checkout-summary': { CheckoutSummary: 'Summary' },
      './checkout-shipping-form': { CheckoutShippingForm: 'Shipping' },
      './checkout-payment-selector': { CheckoutPaymentSelector: 'Selector' },
      './checkout-review': { CheckoutReview: 'Review' },
    })
    const { CheckoutDetailsForm } = ui('components/checkout/checkout-details-form.tsx')
    function render() {
      effects.length = timers.length = stateIndex = refIndex = requestIndex = 0
      const view = CheckoutDetailsForm({ checkoutType })
      effects.forEach(fn => fn())
      return view.props
    }
    async function start() {
      timers.find(entry => entry.delay === 500).fn()
      for (let i = 0; !finish && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 2))
      assert.equal(typeof finish, 'function')
    }
    assert.equal(render().disabled, true)
    await start()
    assert.equal(calls[0][1], checkoutType === 'guest' ? '/checkout/guest-session' : '/checkout/quote')
    delivery = { ...delivery, address_line_1: '9 Updated Road' }
    render()
    finish()
    finish = undefined
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(render().quote, undefined)
    await start()
    finish()
    await new Promise(resolve => setImmediate(resolve))
    const current = render()
    assert.equal(current.quote.shipping.address, '9 Updated Road')
    assert.equal(current.disabled, true)
    bag = reviewPrices(bag, current.quote.items, true)
    assert.equal(render().disabled, false)
    assert.equal(events.filter(([name]) => name === 'add_shipping_info').length, 1)
    assert.doesNotMatch(JSON.stringify(events), /Updated Road|08012345678|guest@example/)
    timers.find(entry => entry.delay > 500).fn()
    assert.equal(render().disabled, true)
  })
}
