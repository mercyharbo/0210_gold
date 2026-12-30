import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

let result
const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: 'a' },
  '@/components/ui/button': { Button: 'button' },
  '@/components/ui/api-feedback': { ApiFeedback: ({ message }) => message },
  '@/hooks/use-commerce-endpoint': { useCheckoutOrder: () => result },
  './verified-order-effects': { VerifiedOrderEffects: () => 'effects-mounted' },
  './order-confirmation-loading': { OrderConfirmationLoading: () => 'Loading order' },
})
const { OrderConfirmation } = load('components/orders/order-confirmation.tsx')
const id = '264ec239-2d82-4360-bb7d-f9a2c990aee2'
const order = {
  id, checkout_type: 'guest', status: 'paid', acceptance_status: 'pending',
  created_at: '2026-12-30', payment_attempts: [],
  items: [{
    name: 'Necklace', slug: 'necklace', karat: '18k', weight_grams: '2.125',
    variant_sku: 'NC-001', quantity: 2, unit_price: '500.00', line_total: '1000.00',
  }],
  shipping: { name: 'Customer', phone: '08012345678', address: 'Example road', locality: 'Example district',
    country: 'Nigeria', state: 'Lagos', local_area: 'Ikeja' },
  subtotal: '1000.00', delivery: '25.50', total: '1025.50', fulfilment_status: 'unfulfilled',
  tracking_reference: 'Parcel-1',
}

function render(changes = {}, read = {}, props = {}) {
  result = { data: { data: { ...order, ...changes } }, ...read }
  return renderToStaticMarkup(React.createElement(OrderConfirmation, {
    orderId: id, checkoutType: 'guest', ...props,
  }))
}

test('paid guest sees a receipt, pending acceptance and refresh without delivery claims', () => {
  const html = render()
  for (const value of ['Payment confirmed', 'pending acceptance', 'Refresh order', '18K / 2.125 g',
    'SKU: NC-001', 'Quantity: 2', '₦1,025.50', 'Example district', 'checkout_type=guest',
    'original browser', 'effects-mounted', 'role="status"']) {
    assert.ok(html.includes(value), value)
  }
  assert.doesNotMatch(html, /Track delivery|Parcel-1|Delivery status/)
  assert.match(render({}, { isValidating: true }), /disabled=""[^>]*>Refreshing/)
})

test('accepted and legacy paid orders retain tracking and checkout ownership', () => {
  const accepted = render({ acceptance_status: 'accepted', checkout_type: 'signed_in',
    fulfilment_status: 'shipped' }, {}, { checkoutType: 'signed_in' })
  assert.match(accepted, /Order accepted/)
  assert.match(accepted, /Dispatched/)
  assert.ok(accepted.includes('/track-order?order_id=' + id + '&amp;checkout_type=signed_in'))
  assert.match(accepted, /Parcel-1/)
  assert.doesNotMatch(accepted, /Guest access/)
  assert.match(render({ acceptance_status: 'not_required' }), /Track delivery/)
})

test('declined orders show only the refund progress supported by the backend', () => {
  for (const [statuses, message] of [
    [['manual', 'failed', 'review'], 'needs follow-up'],
    [['requested', 'submitting', 'processing'], 'in progress'],
    [[null], 'refund is pending'],
    [['confirmed'], 'refund has been sent'],
  ]) {
    for (const refund_status of statuses) {
      const html = render({ acceptance_status: 'declined', refund_status })
      assert.ok(html.includes(message))
      assert.doesNotMatch(html, /Track delivery|Parcel-1|Order accepted/)
      if (refund_status !== 'confirmed') assert.doesNotMatch(html, /has been sent/)
    }
  }
})

test('unpaid orders never imply acceptance, dispatch or payment success', () => {
  for (const status of ['awaiting_payment', 'cancelled', 'expired', 'payment_review']) {
    assert.doesNotMatch(render({ status }), /pending acceptance|Payment confirmed|Track delivery|Parcel-1/)
  }
})

test('missing, mismatched and denied reads hide cached details and effects', () => {
  const error = { status: 401, message: 'Session expired' }
  for (const html of [render({ id: 'another' }), render({ checkout_type: 'signed_in' }),
    render({}, {}, { orderId: null }), render({}, { error })]) {
    assert.doesNotMatch(html, /Necklace|Example road|effects-mounted|Payment confirmed/)
  }
  assert.match(render({}, { error }), /Session expired/)
  assert.match(render({}, { error }, { checkoutType: 'signed_in' }), /Sign in/)
})
