import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const fixture = {
  period: '30d', start_date: '2026-11-04', end_date: '2026-12-03', timezone: 'Africa/Lagos',
  generated_at: '2026-12-03T12:00:00Z', currency: 'NGN', payment_environment: 'sandbox',
  metrics: { accepted_sales: '80.00', accepted_orders: 1, payment_received: '100.01', paid_orders: 2, average_order_value: '50.01', orders_placed: 3 },
  trend: [{ date: '2026-12-03', payment_received: '100.01', paid_orders: 2 }],
  top_products: [], recent_orders: [],
  attention: { awaiting_preparation: 1, payment_reviews: 0, low_stock_products: 2, pending_decisions: 1,
    ready_to_dispatch: 3, inspection_holds: 0, refund_follow_up: 1, available_units: 4, out_of_stock_products: 1 },
}

function harness() {
  const reads = [], updates = [], permissions = ['dashboard.view']
  let period = '30d', refreshes = 0
  const response = { isLoading: true, isValidating: true, mutate: async () => { refreshes++ } }
  const stubs = {
    react: { useState: () => [period, (value) => { period = value }] },
    '@/components/admin/inventory-history/history-results': { ChannelResults: 'Channels' },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => ({ data: { data: { role: 'admin', permissions } } }),
      useAdminCollections: dates => {
        updates.push(dates)
        return { isValidating: false, data: { data: [] } }
      },
      useAdminOverview: (value) => { reads.push(value); return response },
    },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/button': { Button: 'Button' },
  }
  for (const name of ['Select', 'SelectContent', 'SelectItem', 'SelectTrigger', 'SelectValue']) {
    stubs['@/components/ui/select'] ??= {}
    stubs['@/components/ui/select'][name] = name
  }
  for (const name of ['Metrics', 'Trend', 'Products', 'Orders', 'Attention', 'Loading']) {
    stubs[`./overview-${name.toLowerCase()}`] = { [`Overview${name}`]: name }
  }
  const { AdminOverview } = sourceLoader(stubs)('components/admin/overview/admin-overview.tsx')
  stubs['./overview-attention'].OverviewStock = 'Stock'
  return { response, reads, updates, permissions, render: AdminOverview, refreshes: () => refreshes }
}

function text(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node !== 'object') return String(node)
  if (Array.isArray(node)) return node.map(text).join(' ')
  return text(node.props?.children)
}

test('overview loads defaults, uses a matched skeleton and disables refresh during reads', () => {
  const ui = harness(), tree = ui.render()
  assert.deepEqual(ui.reads, ['30d'])
  assert.equal(findAll(tree, (node) => node.type === 'Loading').length, 1)
  assert.equal(findAll(tree, (node) => node.type === 'Button')[0].props.disabled, true)
})

test('period changes preserve previous results with their actual reporting dates', () => {
  const ui = harness()
  Object.assign(ui.response, { data: { data: fixture }, isLoading: false, isValidating: false })
  const tree = ui.render()
  findAll(tree, (node) => node.type === 'Select')[0].props.onValueChange('7d')
  ui.response.isValidating = true
  const next = ui.render()
  assert.equal(ui.reads.at(-1), '7d')
  assert.doesNotMatch(text(next), /Loading last|Updating|Refreshing/)
  assert.match(text(next), /4 Nov 2026/)
  assert.equal(findAll(next, (node) => node.type === 'Metrics')[0].props.metrics.payment_received, '100.01')
})

test('read failures use server messages and retry; refresh failures preserve data', async () => {
  const ui = harness()
  Object.assign(ui.response, { isLoading: false, isValidating: false, error: { status: 503, message: 'Store temporarily unavailable.' } })
  let tree = ui.render()
  const feedback = findAll(tree, (node) => node.type === 'Feedback')[0]
  assert.equal(feedback.props.message, 'Store temporarily unavailable.')
  await feedback.props.onRetry()
  assert.equal(ui.refreshes(), 1)
  assert.equal(findAll(tree, (node) => node.type === 'Metrics').length, 0)
  ui.response.data = { data: fixture }
  tree = ui.render()
  assert.equal(findAll(tree, (node) => node.type === 'Metrics').length, 1)
  assert.match(text(tree), /Showing the previous results/)
  ui.response.error.status = 403
  assert.equal(findAll(ui.render(), (node) => node.type === 'Metrics').length, 0)
})

test('overview hook keys each period separately and validates the response with shared transport', () => {
  const reads = []
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => reads.push({ key, options }) } })
  const { useAdminOverview: readOverview } = load('hooks/use-admin-endpoint.ts')
  for (const period of ['7d', '30d', '90d']) readOverview(period)
  assert.deepEqual(reads.map((read) => read.key), ['7d', '30d', '90d'].map((period) => `/api/admin/overview?period=${period}`))
  const { options } = reads[0]
  assert.equal(options.keepPreviousData, true)
  assert.equal(options.shouldRetryOnError, false)
  assert.equal(options.schema.safeParse(fixture).success, true)
  assert.equal(options.schema.safeParse({ ...fixture, metrics: { ...fixture.metrics, payment_received: 'not money' } }).success, false)
})

test('deleted products retain their names without editor links', () => {
  const load = sourceLoader({ 'next/link': { default: 'Link' } })
  const { OverviewProducts } = load('components/admin/overview/overview-products.tsx')
  const tree = OverviewProducts({ canEdit: true, products: [
    { product_id: null, name: 'Deleted necklace', quantity: 1, amount: '100.01' },
    { product_id: 'active-id', name: 'Current necklace', quantity: 2, amount: '200.02' },
  ] })
  const links = findAll(tree, (node) => node.type === 'Link')
  assert.equal(links.length, 1)
  assert.equal(links[0].props.href, '/admin/products/active-id/edit')
  assert.match(text(tree), /Deleted necklace/)
  const restricted = OverviewProducts({ canEdit: false, products: fixture.top_products.concat({
    product_id: 'active-id', name: 'Necklace', quantity: 1, amount: '1.00',
  }) })
  assert.equal(findAll(restricted, node => node.type === 'Link').length, 0)
})

test('orders show explicit payment states, fulfilment only when paid and no action controls', () => {
  const load = sourceLoader({
    'next/link': { default: 'Link' },
    '@/components/ui/table': Object.fromEntries(['Table', 'TableBody', 'TableCell', 'TableHead', 'TableHeader', 'TableRow'].map((name) => [name, name])),
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
  })
  const { OverviewOrders } = load('components/admin/overview/overview-orders.tsx')
  const base = { id: 'reference', recipient_name: 'Fixture', checkout_type: 'guest',
    created_at: '2026-12-03T12:00:00Z', total: '100.01', fulfilment_status: 'processing' }
  for (const acceptance_status of ['pending', 'declined']) {
    const tree = OverviewOrders({ canView: false, orders: [{ ...base, status: 'paid', acceptance_status }] })
    const labels = findAll(tree, node => node.type === 'StatusBadge').map(node => node.props.label)
    assert.deepEqual(labels, ['Payment confirmed', acceptance_status === 'pending' ? 'Pending decision' : 'Declined'])
    assert.equal(findAll(tree, node => node.type === 'Link').length, 0)
  }
  for (const status of ['paid', 'awaiting_payment', 'payment_review', 'cancelled', 'expired']) {
    const tree = OverviewOrders({ canView: true, orders: [{ ...base, status, acceptance_status: 'accepted' }] })
    assert.equal(findAll(tree, (node) => node.type === 'StatusBadge' && node.props.label === 'Preparing your order').length, status === 'paid' ? 1 : 0)
    assert.equal(findAll(tree, (node) => ['button', 'Button'].includes(node.type)).length, 0)
    assert.equal(findAll(tree, (node) => node.type === 'Link')[0].props.href, '/admin/orders/reference')
    assert.match(text(tree), /₦100\.01/)
    assert.match(text(tree), /Guest checkout/)
  }
})

test('trend has exact accessible daily values and an honest empty state', () => {
  const load = sourceLoader({ recharts: Object.fromEntries(
    ['Bar', 'BarChart', 'CartesianGrid', 'ResponsiveContainer', 'Tooltip', 'XAxis', 'YAxis'].map((name) => [name, name]),
  ) })
  const { OverviewTrend } = load('components/admin/overview/overview-trend.tsx')
  const tree = OverviewTrend({ data: fixture })
  assert.equal(findAll(tree, (node) => node.type === 'table').length, 1)
  assert.match(text(tree), /₦100\.01/)
  assert.equal(findAll(tree, (node) => node.type === 'Bar')[0].props.isAnimationActive, false)
  const empty = OverviewTrend({ data: { ...fixture, metrics: { ...fixture.metrics, paid_orders: 0 } } })
  assert.match(text(empty), /No verified payments in this period/)
  assert.equal(findAll(empty, (node) => node.type === 'BarChart').length, 0)
})

test('channel receipts require reports permission and use the displayed Lagos dates', () => {
  const ui = harness()
  Object.assign(ui.response, { data: { data: fixture }, isLoading: false, isValidating: false })
  assert.equal(findAll(ui.render(), node => node.type === 'Channels').length, 0)
  assert.equal(ui.updates.at(-1), null)
  ui.permissions.push('inventory.reports')
  assert.equal(findAll(ui.render(), node => node.type === 'Channels').length, 1)
  assert.deepEqual(ui.updates.at(-1), { date_from: fixture.start_date, date_to: fixture.end_date })
  ui.response.error = { status: 403, message: 'Denied' }
  assert.equal(findAll(ui.render(), node => node.type === 'Channels').length, 0)
  assert.equal(ui.updates.at(-1), null)
})

test('accepted sales, stock and action links reflect the API and grants', () => {
  const load = sourceLoader({ 'next/link': { default: 'Link' } })
  const { OverviewMetrics } = load('components/admin/overview/overview-metrics.tsx')
  const { OverviewAttention, OverviewStock } = load('components/admin/overview/overview-attention.tsx')
  const props = { attention: fixture.attention, access: { role: 'admin', permissions: ['orders.view'] } }
  assert.match(text(OverviewMetrics(fixture)), /₦80.00/)
  assert.match(text(OverviewStock(props)), /Out of stock/)
  assert.match(text(OverviewAttention(props)), /Pending decisions/)
  const links = findAll([OverviewAttention(props), OverviewStock(props)], node => node.type === 'Link')
  assert.deepEqual(links.map(link => link.props.href), ['/admin/orders'])
})
