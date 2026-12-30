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
