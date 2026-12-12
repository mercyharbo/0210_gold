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
  assert.match(detail, /₦240,000.00/)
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
    status: 'paid', fulfilment_status: 'delivered',
  }
  const table = component('customer-order-table').CustomerOrderTable
  const paid = render(table, { orders: [order] })
  assert.match(paid, /\/admin\/orders\/order%2F1/)
  assert.match(paid, /Ring/)
  assert.match(paid, /3 items/)
  assert.match(paid, /Delivered/)
  const cancelled = render(table, { orders: [{ ...order, items: [], status: 'cancelled' }] })
  assert.match(cancelled, /View order/)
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
