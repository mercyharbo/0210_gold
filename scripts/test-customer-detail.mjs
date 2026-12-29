import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { customer, readUi } from './helpers/admin-customer-review-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const stubs = {
  '@/components/ui/skeleton': { Skeleton: 'span' },
  '@/components/ui/api-feedback': { ApiFeedback: () => null },
  '@/components/ui/button': { Button: 'button' },
  '../customer-review-shared': { CustomerInitials: () => null },
  './customers-loading': { CustomersLoading: () => null },
  'next/link': { default: 'a' },
  '../orders/order-item-image': { OrderItemImage: ({ name }) => createElement('span', null, name) },
}
const load = sourceLoader(stubs)
const component = (file) => load('components/admin/customers/' + file + '.tsx')
stubs['./customer-metric'] = component('customer-metric')
stubs['./customer-summary'] = component('customer-summary')
stubs['@/components/ui/table'] = load('components/ui/table.tsx')
stubs['@/components/ui/status-badge'] = load('components/ui/status-badge.tsx')
const render = (Component, props) => renderToStaticMarkup(createElement(Component, props))

test('detail and directory expose three and four separate labelled metrics including zero counts', () => {
  const detail = render(component('customer-detail-view').CustomerDetailView, { customer })
  assert.equal(detail.match(/<dt /g).length, 3)
  assert.match(detail, /Purchase total/)
  assert.match(detail, /₦120,000.00/)
  assert.match(detail, /Gross payments total ₦240,000.00/)
  assert.match(detail, /mailto:ada@example.com/)
  assert.match(detail, /No phone number/)
  const directory = render(component('directory-metrics').DirectoryMetrics, {
    metrics: { total_customers: 3, paying_customers: 2, new_customers: 0, repeat_buyers: 1 },
  })
  assert.equal(directory.match(/<dt /g).length, 4)
  assert.match(directory, />0<\/dd>/)
})

test('order links identify the first product and keep delivery separate from payment', () => {
  const order = {
    id: 'order/1', created_at: customer.profile.created_at, total: '20000.00',
    items: [{ name: 'Ring', quantity: 2 }, { name: 'Chain', quantity: 1 }],
    status: 'paid', acceptance_status: 'accepted', fulfilment_status: 'delivered',
    audit: [], fulfilment_history: [],
  }
  const table = component('customer-order-table').CustomerOrderTable
  const paid = render(table, { orders: [order], canOpenOrder: true })
  assert.match(paid, /\/admin\/orders\/order%2F1/)
  assert.match(paid, /Ring/)
  assert.match(paid, /3 items/)
  assert.match(paid, /Delivered/)
  const cancelled = render(table, { orders: [{ ...order, items: [], status: 'cancelled' }] })
  assert.doesNotMatch(cancelled, /href=/)
  assert.match(cancelled, /Not started/)
  assert.doesNotMatch(cancelled, /Delivered/)
})

test('order authorization failures hide both cached records', () => {
  const h = readUi()
  h.reads.customer = { data: { data: customer } }
  for (const status of [401, 403]) {
    h.reads.orders = { data: { data: { items: [] } }, error: { status, message: 'Access denied.' } }
    const tree = h.detail(customer.profile.id)
    const [detail] = findAll(tree, (node) => node.type === 'Detail')
    assert.equal(detail.props.customer, undefined)
    assert.equal(detail.props.error, 'Access denied.')
    assert.equal(findAll(tree, (node) => node.type === 'Orders').length, 0)
  }
})

test('profile-only staff skip history and history-only staff get no full order links', () => {
  const h = readUi()
  const access = { role: 'admin', permissions: ['customers.view'] }
  h.reads.access.data.data = access
  h.reads.customer = { data: { data: customer } }
  const profile = h.detail(customer.profile.id)
  assert.equal(h.keys.at(-1), 'orders:null')
  assert.equal(findAll(profile, node => node.type === 'Detail')[0].props.customer, customer)
  assert.equal(findAll(profile, node => node.type === 'Orders').length, 0)
  access.permissions.push('customers.view_order_history')
  const history = () => findAll(h.detail(customer.profile.id), node => node.type === 'Orders')[0].props
  assert.equal(history().canOpenOrder, false)
  assert.match(h.keys.at(-1), /customer_id=identity_example/)
  access.permissions = ['customers.view', 'orders.view']
  assert.equal(history().canOpenOrder, true)
})

test('mismatched customer, guest and stale history pages stay hidden', () => {
  const h = readUi()
  h.reads.customer = { data: { data: customer } }
  const wrong = h.detail('someone-else')
  assert.equal(findAll(wrong, node => node.type === 'Detail')[0].props.customer, undefined)
  assert.equal(h.keys.at(-1), 'orders:null')
  const owned = { customer_id: customer.profile.id, checkout_type: 'signed_in' }
  const history = (order, page = 1) => {
    h.reads.orders = { data: { data: { page, items: [order] } } }
    return findAll(h.detail(customer.profile.id), node => node.type === 'Orders')[0].props
  }
  assert.equal(history(owned).data.items[0], owned)
  for (const result of [history({ ...owned, customer_id: 'other' }),
    history({ ...owned, checkout_type: 'guest' }), history(owned, 2)]) {
    assert.equal(result.data, undefined)
    assert.match(result.error, /could not be verified/)
  }
})

test('declined order activity uses recorded dates, hides private fields and never suggests delivery', () => {
  const order = {
    id: 'order-2', created_at: '2026-12-01T23:30:00Z', total: '20000.00', items: [],
    status: 'paid', acceptance_status: 'declined', refund_status: 'manual',
    fulfilment_status: 'unfulfilled', fulfilment_history: [],
    acceptance: { decision: 'declined', created_at: '2026-12-04T10:00:00Z', note: 'private note' },
    audit: [
      { kind: 'refund_requested', created_at: '2026-12-05T10:00:00Z' },
      { kind: 'payment_received', created_at: '2026-12-03T10:00:00Z', charge_id: 'private charge' },
      { kind: 'private event', created_at: '2026-12-02T10:00:00Z' },
    ],
  }
  const html = render(component('customer-order-table').CustomerOrderTable, { orders: [order], canOpenOrder: false })
  assert.match(html, /Order placed.*WAT.*Payment received.*Declined.*Refund requested/)
  assert.match(html, /Manual follow-up/)
  assert.match(html, /Not started/)
  assert.doesNotMatch(html, /private|Awaiting preparation|href=/)
})
