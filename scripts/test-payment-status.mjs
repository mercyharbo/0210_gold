import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: 'a' },
  '@/components/ui/button': { Button: ({ asChild, children, ...props }) =>
    asChild ? React.cloneElement(children, props) : React.createElement('button', props, children) },
})
const { paymentPresentation, canCancelCheckout, confirmationOrder } = load('lib/commerce/payment-status.ts')
const { PaymentStatusActions } = load('components/orders/payment-status-actions.tsx')
const { PaymentStatusDetails } = load('components/orders/payment-status-details.tsx')
const base = { id: 'known-order', status: 'awaiting_payment', checkout_type: 'guest', total: '1000.00',
  payment_attempts: [{ status: 'pending', checkout_id: 'session' }] }

test('confirmed payment is green and contains no expiry, retry warning or cancellation action', () => {
  const paid = { ...base, status: 'paid' }
  const detail = renderToStaticMarkup(React.createElement(PaymentStatusDetails, { order: paid }))
  const actions = renderToStaticMarkup(React.createElement(PaymentStatusActions, { order: paid, polling: false }))
  assert.match(detail, /text-success/)
  assert.match(detail, /font-semibold/)
  assert.match(detail, /Payment confirmed/)
  assert.doesNotMatch(detail + actions, /Reservation|expires|try again|Before you|Cancel|\/cart|\/checkout|backend|server/)
  assert.match(actions, /View order details/)
  assert.match(actions, /Continue shopping/)
})

test('unresolved and review states never offer paying, cancellation or shopping', () => {
  for (const status of ['awaiting_payment', 'payment_review']) {
    for (const polling of [true, false]) {
      const order = { ...base, status }
      const actions = renderToStaticMarkup(React.createElement(PaymentStatusActions, { order, polling, onCheck: () => {} }))
      assert.doesNotMatch(actions, /Cancel|Proceed|Continue payment|\/cart|\/checkout|\/shop/)
      assert.match(paymentPresentation(order, polling).message, /pay again/)
      assert.equal(paymentPresentation(order, polling).tone, 'warning')
      if (status === 'awaiting_payment' && polling) assert.doesNotMatch(actions, /Check payment status/)
      if (!polling) assert.match(actions, /Check payment status/)
    }
  }
})

test('unknown is pending, while failed initiation, cancelled and expired states are red without refund assurances', () => {
  const unknown = { ...base, payment_attempts: [{ status: 'unknown', checkout_id: null }] }
  assert.equal(paymentPresentation(unknown, true).kind, 'pending')
  const failed = { ...base, payment_attempts: [{ status: 'failed', checkout_id: null, checkout_url: null }] }
  assert.equal(paymentPresentation(failed, false).kind, 'failed')
  for (const status of ['cancelled', 'expired']) {
    const result = paymentPresentation({ ...base, status }, false)
    assert.equal(result.tone, 'destructive')
    assert.match(result.message, /debited/)
    assert.doesNotMatch(result.message, /refund|revers|not charged/)
  }
})

test('checkout cancellation is allowed only before payment activity, including earlier payment sessions', () => {
  assert.equal(canCancelCheckout({ ...base, payment_attempts: [] }), true)
  assert.equal(canCancelCheckout({ ...base, payment_attempts: [{ status: 'failed', checkout_id: null }] }), true)
  for (const status of ['initiating', 'pending', 'unknown', 'succeeded', 'expired']) {
    assert.equal(canCancelCheckout({ ...base, payment_attempts: [{ status, checkout_id: null }] }), false)
  }
  assert.equal(canCancelCheckout({ ...base, payment_attempts: [base.payment_attempts[0], { status: 'failed', checkout_id: null }] }), false)
})

test('a checked paid response remains confirmed if a stale read arrives; a genuine review update remains visible', () => {
  const paid = { ...base, status: 'paid' }
  assert.equal(confirmationOrder(base, paid), paid)
  assert.equal(confirmationOrder(paid, base), paid)
  const review = { ...base, status: 'payment_review' }
  assert.equal(confirmationOrder(review, paid), review)
})

test('automatic provider verification runs once at twelve seconds, stops after the window and prevents overlap', async () => {
  const timers = new Map(), refs = [], values = []
  let refIndex = 0, stateIndex = 0, effects = [], checks = 0, finishCheck
  let order = base
  const mutations = []
  globalThis.window = {
    setTimeout: (callback, delay) => { timers.set(delay, callback); return delay },
    clearTimeout: (id) => timers.delete(id),
  }
  const mockLoad = sourceLoader({
    react: {
      useState: (initial) => { const index = stateIndex++; if (!(index in values)) values[index] = initial
        return [values[index], (next) => { values[index] = next }] },
      useRef: (initial) => refs[refIndex++] ||= { current: initial },
      useEffect: (effect) => effects.push(effect), useCallback: (handler) => handler,
    },
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/api-feedback': { ApiFeedback: () => null },
    '@/hooks/use-commerce-endpoint': { useCheckoutOrder: () => ({ data: { data: order }, mutate: async (...args) => mutations.push(args) }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async () => {
      checks++; return new Promise((resolve) => { finishCheck = resolve })
    } }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    './payment-status-details': { PaymentStatusDetails: () => null },
    './payment-status-actions': { PaymentStatusActions: () => null },
    './payment-status-loading': { PaymentStatusLoading: () => null },
    './verified-order-effects': { VerifiedOrderEffects: () => null },
  })
  const { PaymentStatus } = mockLoad('components/orders/payment-status.tsx')
  const render = () => { refIndex = 0; stateIndex = 0; effects = []
    return PaymentStatus({ orderId: 'known-order', checkoutType: 'guest' }) }
  render()
  effects.forEach((effect) => effect())
  assert.equal(checks, 0)
  timers.get(12000)()
  timers.get(12000)()
  assert.equal(checks, 1)
  finishCheck({ success: true, data: { ...base, status: 'paid' } })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(mutations.length, 1)
  timers.get(60000)()
  render()
  const previous = checks
  effects.forEach((effect) => effect())
  assert.equal(checks, previous)
  order = { ...base, status: 'paid' }
})
