import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const id = '00000000-0000-4000-8000-000000000001'
function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}
const find = (node, type) => findAll(node, (child) => child.type === type)[0]

function mount() {
  const values = [], calls = []
  let index = 0, refreshes = 0
  const read = { data: undefined, isLoading: false, isValidating: false, mutate: () => { refreshes++ } }
  const account = { error: { status: 401 }, isLoading: false }
  const form = { formState: { errors: {} }, register: () => ({}), handleSubmit: (submit) => submit }
  const load = sourceLoader({
    react: { useState: (initial) => {
      const at = index++
      if (!(at in values)) values[at] = typeof initial === 'function' ? initial() : initial
      return [values[at], (value) => { values[at] = value }]
    }, useId: () => 'review-fixture' },
    'react-hook-form': { useForm: () => form, useWatch: ({ name }) => name === 'rating' ? 0 : '' },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-commerce-endpoint': { useCheckoutOrder: (...args) => { calls.push(args); return read } },
    '@/hooks/use-account-endpoint': { useAccountProfile: () => account },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/textarea': { Textarea: 'Textarea' },
    '@/components/ui/field': { Field: 'Field', FieldError: 'FieldError', FieldGroup: 'FieldGroup', FieldLabel: 'FieldLabel' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/skeleton': { Skeleton: 'Skeleton' },
    '@/components/profile/profile-order-status': { ProfileOrderStatus: 'Status' },
    './order-tracking-form': { OrderTrackingForm: 'TrackingForm' },
    './order-tracking-result': { OrderTrackingResult: 'TrackingResult' },
    './order-tracking-loading': { OrderTrackingResultLoading: 'Loading' },
    './order-tracking-progress': { OrderTrackingProgress: 'Progress' },
    './product-review-form': { ProductReviewForm: 'ReviewForm' },
  })
  const { OrderTracking } = load('components/orders/order-tracking.tsx')
  return { load, read, account, calls, form, refreshes: () => refreshes,
    render: (props = {}) => { index = 0; return OrderTracking(props) } }
}

test('tracking validates references before reads and supports explicit owned links', () => {
  const h = mount()
  h.render({ initialReference: 'invalid', initialCheckoutType: 'guest' })
  assert.deepEqual(h.calls.at(-1), [null, 'guest'])
  const { trackingTarget } = h.load('lib/commerce/order-tracking.ts')
  assert.equal(trackingTarget(id, 'other'), null)
  assert.deepEqual(trackingTarget(` ${id} `, 'guest'), { order_reference: id, checkout_type: 'guest' })
  const linked = mount()
  linked.render({ initialReference: id, initialCheckoutType: 'guest' })
  assert.deepEqual(linked.calls.at(-1), [id, 'guest'])
})

test('account failure never switches to guest; drafts clear results and explicit mode changes select a new key', () => {
  const h = mount()
  let tree = h.render()
  find(tree, 'TrackingForm').props.onTrack({ order_reference: id, checkout_type: 'signed_in' })
  h.read.error = { status: 401, message: 'Sign in to continue.' }
  h.read.data = { data: { id, status: 'paid' } }
  tree = h.render()
  assert.deepEqual(h.calls.at(-1), [id, 'signed_in'])
  assert.equal(find(tree, 'TrackingResult'), undefined)
  assert.equal(h.calls.some(([, mode]) => mode === 'guest'), false)
  find(tree, 'TrackingForm').props.onDraftChange()
  tree = h.render()
  assert.equal(find(tree, 'TrackingResult'), undefined)
  assert.equal(h.calls.at(-1)[0], null)
  find(tree, 'TrackingForm').props.onTrack({ order_reference: id, checkout_type: 'guest' })
  tree = h.render()
  assert.deepEqual(h.calls.at(-1), [id, 'guest'])
  assert.match(JSON.stringify(tree), /original browser|browser where you placed/)
})

test('tracking handles initial loading, retained background data, retries and same-target refresh', () => {
  const h = mount(), props = { initialReference: id, initialCheckoutType: 'signed_in' }
  h.read.isLoading = true
  assert.ok(find(h.render(props), 'Loading'))
  h.read.isLoading = false
  h.read.data = { data: { id, status: 'paid' } }
  h.read.error = { status: 503, message: 'Temporarily unavailable.' }
  let tree = h.render(props)
  assert.ok(find(tree, 'TrackingResult'))
  find(tree, 'Feedback').props.onRetry()
  find(tree, 'TrackingForm').props.onTrack({ order_reference: id, checkout_type: 'signed_in' })
  assert.equal(h.refreshes(), 2)
  h.read.error = { status: 404, message: 'Order was not found.' }
  tree = h.render(props)
  assert.equal(find(tree, 'TrackingResult'), undefined)
})

test('tracking form has purchase mode and reference only; status never exposes payment or cancellation controls', () => {
  const h = mount()
  const { OrderTrackingForm } = h.load('components/orders/order-tracking-form.tsx')
  const fields = JSON.stringify(OrderTrackingForm({ defaults: {}, busy: false, onTrack: () => {}, onDraftChange: () => {} }))
  assert.doesNotMatch(fields, /tracking-email|type":"email/)
  const { OrderTrackingResult } = h.load('components/orders/order-tracking-result.tsx')
  for (const status of ['paid', 'awaiting_payment', 'payment_review', 'expired', 'cancelled']) {
    const view = JSON.stringify(OrderTrackingResult({ order: {
      id, status, checkout_type: 'guest', created_at: '2026-12-03T00:00:00Z', total: '1000.00', items: [],
    } }))
    assert.doesNotMatch(view, /payment-attempts|Cancel order|Pay again|checkout_url/)
    if (status === 'awaiting_payment') assert.match(view, /don’t pay again/)
  }
})

test('review UI separates unconnected, loading, empty, error and real approved data without fabricated ratings', () => {
  const h = mount()
  const { ProductReviews } = h.load('components/catalog/product-reviews.tsx')
  const props = { productId: id, productSlug: 'gold-pendant' }
  assert.match(JSON.stringify(ProductReviews(props)), /once this section is connected/)
  assert.doesNotMatch(JSON.stringify(ProductReviews(props)), /5.0|No reviews yet/)
  assert.ok(find(ProductReviews({ ...props, isLoading: true }), 'Skeleton'))
  const empty = { items: [], total: 0, page: 1, page_size: 24, average_rating: null, rating_count: 0 }
  assert.match(JSON.stringify(ProductReviews({ ...props, reviewResults: empty })), /No reviews yet/)
  const data = { ...empty, total: 25, rating_count: 25, average_rating: '4.20', items: [{
    id: 'review', author_name: 'Ada', rating: 4, comment: 'Accurate description.', verified_purchase: true, created_at: '2026-12-03T00:00:00Z',
  }] }
  let selectedPage
  const view = ProductReviews({ ...props, reviewResults: data, onPageChange: (page) => { selectedPage = page } })
  assert.match(JSON.stringify(view), /4.20|Verified purchase|Accurate description/)
  findAll(view, (node) => node.type === 'Button' && node.props.children === 'Next')[0].props.onClick()
  assert.equal(selectedPage, 2)
  assert.equal(find(ProductReviews({ ...props, errorMessage: 'Reviews unavailable.' }), 'Feedback').props.message, 'Reviews unavailable.')
})

test('review form validates purchase-review fields but cannot submit or collect identity details', () => {
  const h = mount()
  const { ProductReviewForm, productReviewSchema } = h.load('components/catalog/product-review-form.tsx')
  const view = ProductReviewForm({ productId: id })
  assert.equal(find(view, 'Button').props.disabled, true)
  assert.equal(findAll(view, (node) => node.type === 'input' && node.props.type === 'radio').length, 5)
  assert.match(JSON.stringify(view), /signed-in, verified customers who bought/)
  assert.doesNotMatch(JSON.stringify(view), /customerEmail|customerName|type":"email/)
  assert.equal(productReviewSchema.safeParse({ rating: 5, comment: 'Good' }).success, true)
  for (const value of [{ rating: 0, comment: 'Good' }, { rating: 5, comment: ' ' }, { rating: 5, comment: 'x'.repeat(2001) }]) {
    assert.equal(productReviewSchema.safeParse(value).success, false)
  }
})

test('tracking remains private and neither tracking nor unwired review components introduce requests or analytics', () => {
  const route = fs.readFileSync('app/(index)/track-order/page.tsx', 'utf8')
  assert.match(route, /robots: privateRobots/)
  for (const file of ['components/orders/order-tracking.tsx', 'components/orders/order-tracking-result.tsx', 'components/catalog/product-reviews.tsx', 'components/catalog/product-review-form.tsx']) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /trackEcommerce|trackPageView|VerifiedOrderEffects|fetch\(|execute\(/)
  }
})

test('tracking sign-in link appears only after a confirmed unauthenticated account read', () => {
  const h = mount()
  const links = () => findAll(h.render(), (node) => node.type === 'Link' && node.props.href === '/login')
  assert.equal(links().length, 1)
  h.account.isLoading = true
  assert.equal(links().length, 0)
  h.account.isLoading = false
  h.account.error = undefined
  assert.equal(links().length, 0)
  h.account.error = { status: 503 }
  assert.equal(links().length, 0)
})
