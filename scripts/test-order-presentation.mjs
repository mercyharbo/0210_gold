import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'

test('thumbnail uses supplied image/alt, falls back after error and retries a changed URL', () => {
  let failed = null
  const load = sourceLoader({
    react: { useState: () => [failed, (value) => { failed = value }] },
    'next/image': { default: 'Image' },
  })
  const { OrderItemImage } = load('components/admin/orders/order-item-image.tsx')
  const props = { url: 'https://images.example.test/current.webp', alt: 'Current necklace', name: 'Saved name' }
  const images = (tree) => findAll(tree, (node) => node.type === 'Image')
  let tree = OrderItemImage(props)
  assert.equal(images(tree)[0].props.alt, 'Current necklace')
  assert.equal(images(tree)[0].props.fill, true)
  images(tree)[0].props.onError()
  assert.equal(images(OrderItemImage(props)).length, 0)
  tree = OrderItemImage({ ...props, url: 'https://images.example.test/replacement.webp', alt: null })
  assert.equal(images(tree)[0].props.alt, 'Saved name')
  assert.equal(images(OrderItemImage({ ...props, url: null })).length, 0)
})

test('customer progress is paid-only, completed green, current red, upcoming neutral and delivered green', () => {
  const load = sourceLoader()
  const { OrderTrackingProgress } = load('components/orders/order-tracking-progress.tsx')
  const stages = ['unfulfilled', 'processing', 'shipped', 'delivered']
  for (const [current, fulfilment_status] of stages.entries()) {
    const tree = OrderTrackingProgress({ order: { ...order, fulfilment_status } })
    const steps = findAll(tree, (node) => node.type === 'li')
    assert.equal(steps.length, 4)
    assert.equal(steps[current].props['aria-current'], 'step')
    for (const [index, step] of steps.entries()) {
      assert.match(step.props.className, index < current || current === 3 ? /bg-success\/10/ : index === current ? /bg-primary / : /bg-gray-50/)
    }
  }
  for (const status of ['awaiting_payment', 'payment_review', 'expired', 'cancelled']) {
    assert.equal(OrderTrackingProgress({ order: { ...order, status } }), null)
  }
})

test('admin progress has a red-tinted surface and retains red bars and saved tracking details', () => {
  const { OrderDetailProgress } = sourceLoader()('components/admin/orders/order-detail-progress.tsx')
  const tree = OrderDetailProgress({ order: { ...order, fulfilment_status: 'shipped', carrier: 'Courier', tracking_reference: 'REF-1' } })
  assert.match(tree.props.className, /bg-primary\/5/)
  assert.match(tree.props.className, /border-primary\/20/)
  assert.equal(findAll(tree, (node) => node.type === 'span' && node.props.className.includes('bg-primary')).length, 3)
  assert.match(JSON.stringify(tree), /Courier/)
  assert.match(JSON.stringify(tree), /REF-1/)
})

test('admin runtime validation retains thumbnail fields and rejects malformed URLs', () => {
  const { adminOrderSchema } = sourceLoader()('lib/validations/admin-orders.ts')
  const item = { product_id: 'product', slug: 'pendant', name: 'Saved pendant', quantity: 1, size: null,
    color: null, karat: null, unit_price: '100.01', line_total: '100.01', image_url: 'https://images.example.test/current.webp', image_alt: null }
  assert.equal(adminOrderSchema.parse({ ...order, items: [item] }).items[0].image_url, item.image_url)
  assert.equal(adminOrderSchema.safeParse({ ...order, items: [{ ...item, image_url: 'invalid' }] }).success, false)
})
