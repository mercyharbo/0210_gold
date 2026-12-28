import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { adminUi, findAll } from './helpers/admin-ui-harness.mjs'
import { order } from './helpers/admin-orders-harness.mjs'

const load = sourceLoader()
const { refundLabels } = load('lib/commerce/order-workflow.ts')
const find = (tree, type) => findAll(tree, item => item.type === type)[0]
const url = '/admin/refunds'
const manual = { ...order, acceptance_status: 'declined', refund_status: 'manual', refund_required: true }

test('refund queue is private and only appears with both permissions or super admin access', () => {
  const h = adminUi()
  const { AdminSidebar } = h.load('components/admin/admin-sidebar.tsx')
  const access = { role: 'admin', permissions: ['orders.view'] }
  h.navigate(url)
  const selected = () => findAll(AdminSidebar(), node => node.type === 'SidebarMenuButton' && node.props.isActive)
  assert.equal(selected()[0].props.tooltip, 'Refunds')
  h.access.data.data = access
  assert.equal(selected().length, 0)
  access.permissions.push('orders.manage_refunds')
  assert.equal(selected().length, 1)
  access.permissions.shift()
  assert.equal(selected().length, 0)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(url), null)
  const page = sourceLoader({ '@/components/admin/refunds/refund-queue': { RefundQueue: 'Queue' } })('app/(admin)/admin/refunds/page.tsx')
  assert.equal(page.metadata.robots.index, false)
  assert.equal(page.metadata.robots.follow, false)
})

function queue() {
  let view, query, debounce
  const results = { items: [manual], total: 25, page: 1, page_size: 24 }
  const read = { data: { data: results } }
  const ui = sourceLoader({
    react: { useState: initial => [view ?? initial, next => { view = next }] },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Header' },
    '@/components/admin/orders/orders-loading': { OrdersLoading: 'Loading' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/admin/admin-filter-sheet': { AdminFilterSheet: 'Sheet' },
    '@/hooks/use-admin-endpoint': { useAdminOrders: (key, options) => {
      assert.equal(options.keepPreviousData, false)
      query = key
      return read
    } },
    '@/hooks/use-debounced-value': { useDebouncedValue: value => debounce ?? value },
    './refund-list': { RefundList: 'List' },
    './refund-filters': { RefundFilterFields: 'Filters', defaults: { status: '', sort: 'newest' } },
  })
  const { RefundQueue } = ui('components/admin/refunds/refund-queue.tsx')
  return { render: RefundQueue, read, results, key: () => query, delay: value => { debounce = value } }
}

test('server pagination, all seven statuses and search preserve the declined-order restriction', () => {
  const h = queue()
  const tree = h.render()
  assert.equal(new URLSearchParams(h.key()).get('acceptance_status'), 'declined')
  findAll(tree, node => node.type === 'Button' && node.props.children === 'Next')[0].props.onClick()
  h.render()
  assert.equal(new URLSearchParams(h.key()).get('page'), '2')
  find(h.render(), 'Sheet').props.onSearch('A + B')
  for (const status of Object.keys(refundLabels)) {
    find(h.render(), 'Filters').props.change({ status, sort: 'oldest' })
    h.render()
    assert.deepEqual(Object.fromEntries(new URLSearchParams(h.key())), {
      page: '1', page_size: '24', sort: 'oldest', q: 'A + B', acceptance_status: 'declined', refund_status: status,
    })
  }
  h.delay('stale')
  assert.ok(find(h.render(), 'Loading'))
  assert.equal(h.key(), null)
})

test('failed refresh warns, lost authorization hides records and empty results offer reset', () => {
  const h = queue()
  h.read.error = { status: 503, message: 'Service unavailable' }
  assert.ok(find(h.render(), 'List'))
  assert.equal(find(h.render(), 'Feedback').props.message, 'Service unavailable')
  for (const status of [401, 403]) {
    h.read.error.status = status
    assert.equal(find(h.render(), 'List'), undefined)
  }
  h.read.error = undefined
  h.results.items = []
  h.results.total = 0
  find(h.render(), 'Filters').props.change({ status: 'review', sort: 'oldest' })
  find(h.render(), 'Sheet').props.onSearch('Ada')
  find(h.render(), 'Sheet').props.onReset()
  assert.equal(find(h.render(), 'Sheet').props.search, 'Ada')
  assert.equal(new URLSearchParams(h.key()).get('sort'), 'newest')
  h.render()
  assert.equal(new URLSearchParams(h.key()).has('refund_status'), false)
})

test('case rows show full amounts and follow-up guidance without financial actions', () => {
  const { RefundList } = sourceLoader({ 'next/link': { default: 'Link' } })('components/admin/refunds/refund-list.tsx')
  const tree = RefundList({ orders: [manual] })
  assert.equal(find(tree, 'Link').props.href, '/admin/orders/' + order.id)
  assert.ok(findAll(tree, node => node.props?.href === '/admin/orders/' + order.id + '/refund').length)
  assert.match(JSON.stringify(tree), /₦150.01/)
  assert.match(JSON.stringify(tree), /independently verified/)
  assert.equal(find(tree, 'button'), undefined)
  for (const status of Object.keys(refundLabels)) {
    const row = RefundList({ orders: [{ ...manual, refund_status: status }] })
    assert.ok(JSON.stringify(row).includes(refundLabels[status]))
  }
})
