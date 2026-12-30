import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: 'a' },
  '@/components/orders/order-tracking': { OrderTracking: 'Tracking' },
  '@/lib/seo': { privateRobots: {} },
})
const { OrderTrackingResult } = load('components/orders/order-tracking-result.tsx')
const id = 'abcde123-2d82-4360-bb7d-f9a2c990aee2'
const order = {
  id, checkout_type: 'guest', status: 'paid', acceptance_status: 'accepted',
  created_at: '2026-12-30', payment_attempts: [], total: '1000.00',
  items: [{ product_id: 'example', name: 'Necklace', weight_grams: '1.125', karat: '18k', quantity: 1 }],
  fulfilment_status: 'shipped', tracking_reference: 'Parcel-1', carrier: 'Example courier',
  fulfilment_history: [{ status: 'processing', created_at: '2026-12-30T10:00:00Z' }],
}

function render(changes) {
  return renderToStaticMarkup(React.createElement(OrderTrackingResult, { order: { ...order, ...changes } }))
}

test('tracking links reject ambiguous parameters and normalise valid references', async () => {
  const page = load('app/(index)/track-order/page.tsx').default
  const props = async (order_id, checkout_type) =>
    (await page({ searchParams: Promise.resolve({ order_id, checkout_type }) })).props
  assert.equal((await props([id, id], 'guest')).initialReference, '')
  assert.equal((await props(id, ['guest', 'signed_in'])).initialReference, '')
  assert.equal((await props(id, 'bad')).initialReference, '')
  assert.equal((await props(id.toUpperCase(), 'guest')).initialReference, id)
})

test('paid pending orders show acceptance guidance and a guest receipt without delivery details', () => {
  const html = render({ acceptance_status: 'pending' })
  assert.match(html, /pending acceptance/)
  assert.match(html, /18K · 1.125 g · Quantity 1/)
  assert.ok(html.includes('/order-success?order_id=' + id + '&amp;checkout_type=guest'))
  assert.doesNotMatch(html, /Delivery progress|Parcel-1|Example courier|Dispatched/)
})

test('accepted deliveries show one current stage, dated history and the saved tracking reference', () => {
  for (const [fulfilment_status, label] of Object.entries({
    unfulfilled: 'Awaiting preparation', processing: 'Preparing your order', shipped: 'Dispatched', delivered: 'Delivered',
  })) {
    const html = render({ fulfilment_status, checkout_type: 'signed_in' })
    assert.ok(html.includes('Order accepted</h3><p class="text-sm leading-6">' + label))
    assert.equal(html.match(/aria-current="step"/g)?.length, 1)
    assert.match(html, /2026-12-30T10:00:00Z/)
    assert.match(html, /Parcel-1/)
    assert.match(html, /checkout_type=signed_in/)
  }
  assert.match(render({ acceptance_status: 'not_required' }), /Delivery progress/)
})

test('declined purchases show the appropriate refund update without a delivery timeline', () => {
  for (const [refund_status, message] of Object.entries({
    manual: 'follow-up', review: 'follow-up', failed: 'follow-up', processing: 'in progress',
    submitting: 'in progress', requested: 'in progress', confirmed: 'has been sent',
  })) {
    const html = render({ acceptance_status: 'declined', refund_status })
    assert.ok(html.includes(message))
    assert.doesNotMatch(html, /Delivery progress|Parcel-1|Order accepted/)
  }
})

test('payment review and unpaid orders cannot show fulfilment or receipts', () => {
  for (const status of ['payment_review', 'awaiting_payment', 'expired', 'cancelled']) {
    assert.doesNotMatch(render({ status }), /Delivery progress|Parcel-1|View order receipt/)
  }
})
