import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const order = {
  id: 'order-id', checkout_type: 'signed_in', acceptance_status: 'accepted', status: 'paid', review_reason: null,
  items: [{ product_id: 'product-id', name: 'Saved necklace name', slug: 'necklace', quantity: 2,
    size: null, color: 'Gold', karat: '18k', unit_price: '120000.00', line_total: '240000.00' }],
  shipping: { name: 'Example recipient', phone: '08012345678', address: '12 Example Street',
    country: 'Nigeria', state: 'Lagos', local_area: 'Ikeja', locality: 'Example area' },
  subtotal: '240000.00', delivery: '5000.00', total: '245000.00', currency: 'NGN',
  created_at: '2026-12-03T10:00:00Z', expires_at: '2026-12-03T10:30:00Z', payment_attempts: [],
  fulfilment_status: 'shipped', carrier: 'Example courier', tracking_reference: 'track-id',
  fulfilment_history: [{ status: 'shipped', carrier: 'Example courier', tracking_reference: 'track-id', created_at: '2026-12-03T10:10:00Z' }],
}

function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}
const find = (node, type) => findAll(node, (child) => child.type === type)[0]

function mount() {
  let index = 0, refreshes = 0
  const state = [], historyCalls = [], detailCalls = []
  const read = { isLoading: false, isValidating: false, data: { data: { items: [order], total: 25, page: 1, page_size: 24 } },
    mutate: async () => { refreshes++ } }
  const detail = { data: { data: order }, mutate: async () => { refreshes++ } }
  const stubs = {
    react: { useState: (initial) => {
      const at = index++
      if (!(at in state)) state[at] = initial
      return [state[at], (value) => { state[at] = value }]
    } },
    '@/hooks/use-account-endpoint': { useAccountOrders: (page) => { historyCalls.push(page); return read } },
    '@/hooks/use-commerce-endpoint': { useCheckoutOrder: (...args) => { detailCalls.push(args); return detail } },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
    '@/components/ui/sheet': Object.fromEntries(['Sheet', 'SheetContent', 'SheetDescription', 'SheetHeader', 'SheetTitle'].map((name) => [name, name])),
    './profile-order-details-sheet': { ProfileOrderDetailsSheet: 'DetailsSheet' },
    './profile-order-details': { ProfileOrderDetails: 'Details' },
    './profile-orders-loading': { ProfileOrdersLoading: 'OrdersLoading', ProfileOrderDetailsLoading: 'DetailsLoading' },
    './profile-order-status': { ProfileOrderStatus: 'Status' },
    '@/components/orders/order-tracking-progress': { OrderTrackingProgress: 'Progress' },
  }
  const load = sourceLoader(stubs)
  const { ProfileOrdersTab } = load('components/profile/profile-orders-tab.tsx')
  const { ProfileOrderDetailsSheet } = load('components/profile/profile-order-details-sheet.tsx')
  return { read, detail, historyCalls, detailCalls, load, refreshes: () => refreshes,
    render: () => { index = 0; return ProfileOrdersTab() },
    sheet: (orderId) => ProfileOrderDetailsSheet({ orderId, onOpenChange: () => {} }) }
}

test('history shows loading, genuine empty, API error and preserved background data separately', async () => {
  const h = mount()
  h.read.data = undefined
  h.read.isLoading = true
  assert.ok(find(h.render(), 'OrdersLoading'))
  h.read.isLoading = false
  h.read.error = { message: 'History unavailable.' }
  assert.equal(find(h.render(), 'Feedback').props.message, 'History unavailable.')
  assert.doesNotMatch(JSON.stringify(h.render()), /haven’t placed/)
  await find(h.render(), 'Feedback').props.onRetry()
  assert.equal(h.refreshes(), 1)
  h.read.data = { data: { items: [order], total: 1, page: 1, page_size: 24 } }
  assert.equal(findAll(h.render(), (node) => node.type === 'article').length, 1)
  h.read.error = undefined
  h.read.data.data = { items: [], total: 0, page: 1, page_size: 24 }
  assert.match(JSON.stringify(h.render()), /haven’t placed/)
})

test('pagination and selection keep only a page and selected ID; totals are formatted, never recalculated', () => {
  const h = mount()
  let tree = h.render()
  const button = (label) => findAll(tree, (node) => node.type === 'Button' && node.props.children === label)[0]
  assert.equal(button('Previous').props.disabled, true)
  button('Next').props.onClick()
  tree = h.render()
  assert.equal(h.historyCalls.at(-1), 2)
  button('View details').props.onClick()
  tree = h.render()
  assert.equal(find(tree, 'DetailsSheet').props.orderId, order.id)
  assert.match(JSON.stringify(tree), /245,000.00/)
  find(tree, 'DetailsSheet').props.onOpenChange(false)
  assert.equal(find(h.render(), 'DetailsSheet').props.orderId, null)
})

test('details use the owned read with independent loading, retry and fresh values', async () => {
  const h = mount()
  h.sheet(null)
  assert.deepEqual(h.detailCalls.at(-1), [null, 'signed_in'])
  h.detail.data = undefined
  h.detail.isLoading = true
  assert.ok(find(h.sheet('different-id'), 'DetailsLoading'))
  h.detail.isLoading = false
  h.detail.error = { message: 'Order was not found.' }
  assert.equal(find(h.sheet(order.id), 'Feedback').props.message, 'Order was not found.')
  await find(h.sheet(order.id), 'Feedback').props.onRetry()
  assert.equal(h.refreshes(), 1)
  h.detail.data = { data: { ...order, fulfilment_status: 'delivered' } }
  assert.equal(find(h.sheet(order.id), 'Details').props.order.fulfilment_status, 'delivered')
})

test('all order states have clear semantic labels; only paid orders show delivery progress', () => {
  const h = mount()
  const { accountOrderStatus } = h.load('lib/commerce/account-orders.ts')
  const { OrderTrackingProgress: ProfileOrderProgress } = h.load('components/orders/order-tracking-progress.tsx')
  const { ProfileOrderStatus } = h.load('components/profile/profile-order-status.tsx')
  for (const [status, tone] of [['paid', 'success'], ['payment_review', 'warning'], ['awaiting_payment', 'warning'], ['cancelled', 'destructive'], ['expired', 'destructive']]) {
    const value = { ...order, status }
    assert.equal(accountOrderStatus(value).tone, tone)
    assert.equal(find(ProfileOrderStatus({ order: value }), 'StatusBadge').props.tone, tone)
    if (status !== 'paid') assert.equal(ProfileOrderProgress({ order: value }), null)
  }
  for (const fulfilment_status of ['unfulfilled', 'processing', 'shipped', 'delivered']) {
    const progress = ProfileOrderProgress({ order: { ...order, fulfilment_status } })
    assert.equal(findAll(progress, (node) => node.props?.['aria-current'] === 'step').length, 1)
    assert.match(JSON.stringify(progress), /track-id/)
  }
})

test('details retain saved values and safe payment-status links without payment/cancel controls or analytics', () => {
  const h = mount()
  const { ProfileOrderDetails } = h.load('components/profile/profile-order-details.tsx')
  const text = JSON.stringify(ProfileOrderDetails({ order: { ...order, status: 'awaiting_payment' } }))
  assert.match(text, /Saved necklace name/)
  assert.match(text, /245,000.00/)
  assert.match(text, /Example area/)
  const { ProfileOrderLink } = h.load('components/profile/profile-order-link.tsx')
  const link = ProfileOrderLink({ order: { ...order, status: 'awaiting_payment' } })
  assert.match(link.props.href, /payment-status/)
  assert.doesNotMatch(text, /payment-attempts|checkout_url|Cancel order|Pay again/)
  for (const name of ['profile-orders-tab', 'profile-order-details', 'profile-order-details-sheet']) {
    assert.doesNotMatch(fs.readFileSync(`components/profile/${name}.tsx`, 'utf8'), /trackEcommerce|VerifiedOrderEffects|execute\(/)
  }
})

test('runtime history schema rejects malformed snapshots and pagination', () => {
  const { accountOrderPageSchema } = sourceLoader()('lib/validations/account-order.ts')
  const value = { items: [order], total: 1, page: 1, page_size: 24 }
  assert.equal(accountOrderPageSchema.safeParse(value).success, true)
  assert.equal(accountOrderPageSchema.safeParse({ ...value, items: [{ ...order, total: 'incorrect' }] }).success, false)
  assert.equal(accountOrderPageSchema.safeParse({ ...value, page: 0 }).success, false)
})

test('authorization failures do not reveal cached order records or details', () => {
  const h = mount()
  h.read.error = { status: 403, message: 'Verify your email.' }
  assert.equal(findAll(h.render(), (node) => node.type === 'article').length, 0)
  for (const status of [401, 403, 404]) {
    h.detail.error = { status, message: 'Order unavailable.' }
    assert.equal(find(h.sheet(order.id), 'Details'), undefined)
  }
})

test('denied history closes selected details and mismatched reads cannot display a different order', () => {
  const h = mount()
  const tree = h.render()
  assert.match(JSON.stringify(tree), /Saved necklace name/)
  assert.match(JSON.stringify(tree), /Page 1 of 2/)
  findAll(tree, (node) => node.props?.children === 'View details')[0].props.onClick()
  assert.equal(find(h.render(), 'DetailsSheet').props.orderId, order.id)
  h.read.error = { status: 403, message: 'No longer authorized.' }
  assert.equal(find(h.render(), 'DetailsSheet').props.orderId, null)
  assert.equal(find(h.sheet('different'), 'Details'), undefined)
  h.detail.data.data = { ...order, checkout_type: 'guest' }
  assert.equal(find(h.sheet(order.id), 'Details'), undefined)
})

test('history schema rejects guest purchases and a failed second page can return to the first', () => {
  const h = mount()
  const { accountOrderPageSchema } = h.load('lib/validations/account-order.ts')
  const result = { ...h.read.data.data, items: [{ ...order, checkout_type: 'guest' }] }
  assert.equal(accountOrderPageSchema.safeParse(result).success, false)
  findAll(h.render(), (node) => node.props?.children === 'Next')[0].props.onClick()
  h.read.data = undefined
  h.read.error = { status: 503, message: 'Try later.' }
  findAll(h.render(), (node) => node.props?.children === 'Previous')[0].props.onClick()
  h.render()
  assert.equal(h.historyCalls.at(-1), 1)
})

test('a failed details refresh labels saved data and offers one read-only retry', async () => {
  const h = mount()
  h.detail.error = { status: 503, message: 'Service unavailable.' }
  const tree = h.sheet(order.id)
  assert.match(JSON.stringify(tree), /last available order details/)
  assert.equal(find(tree, 'Feedback').props.message, 'Service unavailable.')
  assert.equal(find(tree, 'Button'), undefined)
  await find(tree, 'Feedback').props.onRetry()
  assert.equal(h.refreshes(), 1)
})
