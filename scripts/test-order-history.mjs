import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: 'a' },
  '@/components/ui/status-badge': { StatusBadge: ({ label }) => label + ' ' },
})
const { ProfileOrderStatus } = load('components/profile/profile-order-status.tsx')
const { ProfileOrderLink } = load('components/profile/profile-order-link.tsx')
const { ProfileOrderDetails } = load('components/profile/profile-order-details.tsx')
const order = {
  id: 'test-reference', checkout_type: 'signed_in', status: 'paid', payment_attempts: [],
  items: [], shipping: {}, created_at: '2026-12-30', total: '15.00', subtotal: '15.00', delivery: '0',
  fulfilment_status: 'shipped', tracking_reference: 'Parcel-1', fulfilment_history: [],
}
const render = (component, changes) =>
  renderToStaticMarkup(React.createElement(component, { order: { ...order, ...changes } }))

test('pending acceptance keeps payment visible and suppresses delivery claims', () => {
  const changes = { acceptance_status: 'pending' }
  const html = render(ProfileOrderDetails, changes)
  assert.match(html, /Payment confirmed Pending acceptance/)
  assert.doesNotMatch(html, /Dispatched|Parcel-1|Delivery progress/)
  assert.match(html, /track-order\?order_id=test-reference&amp;checkout_type=signed_in/)
})

test('declines explain refund progress without showing a delivery timeline', () => {
  for (const [refund_status, label] of [
    [null, 'Refund pending'], ['manual', 'Refund needs follow-up'], ['review', 'Refund needs follow-up'],
    ['failed', 'Refund needs follow-up'], ['requested', 'Refund in progress'], ['processing', 'Refund in progress'],
    ['submitting', 'Refund in progress'], ['confirmed', 'Refund sent'],
  ]) {
    const html = render(ProfileOrderDetails, { acceptance_status: 'declined', refund_status })
    assert.ok(html.includes('Order declined ' + label))
    assert.match(html, /View refund status/)
    assert.doesNotMatch(html, /Parcel-1|Dispatched|Delivery progress|Payment confirmed/)
  }
})

test('accepted and legacy purchases show current delivery progress', () => {
  assert.match(render(ProfileOrderStatus, { acceptance_status: 'accepted' }), /Order accepted Dispatched/)
  assert.match(render(ProfileOrderStatus, { acceptance_status: 'not_required' }), /Dispatched/)
  assert.match(render(ProfileOrderStatus, { acceptance_status: 'accepted', fulfilment_status: 'delivered' }), /Delivered/)
})

test('unpaid orders route to payment status only when relevant', () => {
  for (const status of ['awaiting_payment', 'payment_review', 'expired', 'cancelled']) {
    const changes = { status, acceptance_status: 'pending' }
    assert.doesNotMatch(render(ProfileOrderStatus, changes), /Pending acceptance|Dispatched/)
    const link = render(ProfileOrderLink, changes)
    if (status === 'awaiting_payment' || status === 'payment_review') {
      assert.match(link, /payment-status\?order_id=test-reference&amp;checkout_type=signed_in/)
    } else {
      assert.equal(link, '')
    }
  }
  assert.equal(render(ProfileOrderLink, { checkout_type: 'guest' }), '')
})

test('account details use saved prices, selected options and the approved purchase-time gold rate', () => {
  const { accountOrderSchema } = load('lib/validations/account-order.ts')
  const line = {
    product_id: 'saved-id', name: 'Saved pendant', slug: 'saved-pendant', sku: '0210-PD-0001',
    quantity: 2, unit_price: '212500.00', line_total: '425000.00', karat: '18k',
    color: 'Gold', size: null, weight_grams: '2.125',
    price_breakdown: {
      currency: 'NGN', karat: '18k', weight_grams: '2.125', selling_rate_per_gram: '100000.00',
      gold_amount: '212500.00', making_charge: '0', retail_fixed: '0', retail_percentage_amount: '0',
      retail_per_gram_amount: '0', rounding_adjustment: '0', total: 212500, rate_revision: 'internal-revision',
    },
  }
  const snapshot = {
    ...order, items: [line], acceptance_status: 'accepted', review_reason: null, expires_at: '2026-12-31',
    created_at: '2026-12-30T22:35:00Z', subtotal: '425000.00', delivery: '5000.50', total: '430000.50',
    currency: 'NGN', carrier: 'Saved carrier', shipping: {
      name: 'Example customer', phone: '08012345678', address: 'Example address', locality: 'Original district',
      country: 'Nigeria', state: 'Lagos', local_area: 'Ikeja',
    },
    fulfilment_history: [
      { status: 'processing', created_at: '2026-12-31T09:30:00Z', carrier: null, tracking_reference: null },
      { status: 'shipped', created_at: '2026-12-31T12:40:00Z', carrier: 'Saved carrier', tracking_reference: 'Parcel-1' },
    ],
  }
  const parsed = accountOrderSchema.parse(snapshot)
  const html = render(ProfileOrderDetails, parsed)
  for (const value of ['Saved pendant', '0210-PD-0001', '18K', '2.125 g', 'Colour: Gold', '₦100,000.00 per gram',
    'Quantity 2', '₦212,500.00 each', '₦425,000.00', '₦5,000.50', '₦430,000.50', 'Original district',
    'Saved carrier', 'Parcel-1', '23:35 WAT', '10:30 WAT', '13:40 WAT']) {
    assert.ok(html.includes(value), value)
  }
  assert.ok(html.indexOf('10:30 WAT') < html.indexOf('13:40 WAT'))
  assert.doesNotMatch(html, /internal-revision|supplier|payment_attempts/)
  const invalid = { ...line, price_breakdown: { ...line.price_breakdown, selling_rate_per_gram: 'unknown' } }
  assert.equal(accountOrderSchema.safeParse({ ...snapshot, items: [invalid] }).success, false)
})

test('variant and historic purchases work without gold breakdowns or product codes', () => {
  const item = { name: 'Saved item', quantity: 1, unit_price: '15.00', line_total: '15.00' }
  const html = render(ProfileOrderDetails, { items: [item], acceptance_status: 'not_required' })
  assert.match(html, /₦15.00 each/)
  assert.doesNotMatch(html, /Gold rate|SKU|Selected options|Weight per piece/)
  const variant = render(ProfileOrderDetails, { items: [{ ...item, size: 'M', variant_sku: 'SAVED-M' }] })
  assert.match(variant, /Variant SKU: SAVED-M/)
  assert.match(variant, /Size: M/)
})

test('declines retain the original amount and explain refund status without promising a bank credit', () => {
  const declined = { acceptance_status: 'declined', refund_status: 'manual' }
  const manual = render(ProfileOrderDetails, declined)
  assert.match(manual, /Original order total/)
  assert.match(manual, /contact support with your order number/)
  assert.doesNotMatch(manual, /refund has been sent|Parcel-1/)
  const confirmed = render(ProfileOrderDetails, { ...declined, refund_status: 'confirmed' })
  assert.match(confirmed, /Your bank may take time/)
  assert.doesNotMatch(confirmed, /Delivery updates/)
})
