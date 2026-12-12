import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { customer, readUi } from './helpers/admin-customer-review-harness.mjs'

const load = sourceLoader()
const schemas = load('lib/validations/admin-customer-review.ts')
const query = load('lib/admin/customer-review-query.ts')
const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]
const page = (items) => ({ items, total: 30, page: 2, page_size: 24 })

test('customer filters and sorting reset pagination and build server query keys', () => {
  const store = load('stores/admin-customers-ui.ts').useAdminCustomersUi
  store.getState().reset()
  store.getState().setPage(3)
  store.getState().setBuyer('repeat')
  assert.equal(store.getState().page, 1)
  store.getState().setPage(2)
  store.getState().setSort('paid_total', 'asc')
  assert.equal(store.getState().page, 1)
  assert.equal(query.adminCustomersQuery(' Ada ', 1, store.getState()),
    'page=1&page_size=24&q=Ada&buyer=repeat&sort=paid_total&direction=asc')
  store.getState().reset()
  assert.equal(query.adminCustomersQuery('', 1, store.getState()), 'page=1&page_size=24')
})

test('metrics stay independent of results and either authorization error hides both', () => {
  const h = readUi()
  const metrics = { total_customers: 56, new_customers: 4, paying_customers: 10, repeat_buyers: 5 }
  assert.ok(schemas.customerMetricsSchema.safeParse(metrics).success)
  assert.equal(schemas.customerMetricsSchema.safeParse({ ...metrics, new_customers: -1 }).success, false)
  h.reads.metrics = { data: { data: metrics } }
  h.reads.customers = { data: { data: page([customer]) } }
  h.store.customers.buyer = 'repeat'
  assert.equal(find(h.customers(), 'Metrics').props.metrics.total_customers, 56)
  for (const key of ['metrics', 'customers']) {
    h.reads[key].error = { status: 401, message: 'Sign in to continue.' }
    const tree = h.customers()
    assert.equal(find(tree, 'Metrics'), undefined)
    assert.equal(find(tree, 'Customers').props.data, undefined)
    delete h.reads[key].error
  }
})
