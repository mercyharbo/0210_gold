import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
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
  store.getState().setSort('purchase_total', 'asc')
  assert.equal(store.getState().page, 1)
  assert.equal(query.adminCustomersQuery(' Ada ', 1, store.getState()),
    'page=1&page_size=24&q=Ada&buyer=repeat&sort=purchase_total&direction=asc')
  store.getState().setSearch('Ada')
  store.getState().setPage(3)
  store.getState().resetFilters()
  assert.equal(store.getState().search, 'Ada')
  assert.equal(store.getState().page, 1)
  assert.equal(query.adminCustomersQuery('Ada', 1, store.getState()), 'page=1&page_size=24&q=Ada')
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

test('the shared customer sheet owns buyer, sort and direction controls', () => {
  const store = load('stores/admin-customers-ui.ts').useAdminCustomersUi
  store.getState().reset()
  const ui = sourceLoader({
    '@/components/admin/admin-filter-sheet': { AdminFilterSheet: 'Sheet' },
    '@/components/ui/select': {},
    '@/components/ui/field': {},
    './customer-table': { columns: [['purchases', 'Purchases']] },
    '@/stores/hooks/use-admin-customers': { useStoreAdminCustomers: store.getState },
  })
  const { CustomerToolbar } = ui('components/admin/customers/customer-toolbar.tsx')
  assert.equal(CustomerToolbar().type, 'Sheet')
  CustomerToolbar().props.onSearch('Ada')
  CustomerToolbar().props.children[0].props.onSelect('repeat')
  CustomerToolbar().props.children[1].props.onSelect('purchases')
  CustomerToolbar().props.children[2].props.onSelect('asc')
  assert.equal(CustomerToolbar().props.activeCount, 2)
  assert.equal(store.getState().sort, 'purchases')
  assert.equal(store.getState().direction, 'asc')
  CustomerToolbar().props.onReset()
  assert.equal(CustomerToolbar().props.activeCount, 0)
  assert.equal(CustomerToolbar().props.search, 'Ada')
  store.getState().reset()
})

test('search hides previous rows and pauses the directory request while typing', () => {
  const h = readUi(() => 'Ada')
  h.store.customers.search = 'Grace'
  h.reads.customers = { data: { data: page([customer]) } }
  const view = find(h.customers(), 'Customers')
  assert.equal(h.keys.at(-1), 'customers:null')
  assert.equal(view.props.data, undefined)
  assert.equal(view.props.isLoading, true)
})

test('the directory renders accepted purchases and rejects inconsistent records', () => {
  const schema = schemas.adminCustomerSchema
  assert.ok(schema.safeParse(customer).success)
  assert.equal(schema.safeParse({ ...customer, purchase_count: 3 }).success, false)
  assert.equal(schema.safeParse({ ...customer, purchase_total: undefined }).success, false)
  const ui = sourceLoader({
    'next/link': { default: 'a' },
    '@/components/ui/button': { Button: 'button' },
    '../customer-review-shared': { CustomerInitials: 'span' },
    '@/stores/hooks/use-admin-customers': { useStoreAdminCustomers: () => ({ sort: 'purchases', direction: 'desc' }) },
  })
  const { CustomerTable } = ui('components/admin/customers/customer-table.tsx')
  const html = renderToStaticMarkup(CustomerTable({ customers: [customer] }))
  assert.match(html, /Purchases 1 · Orders 3/)
  assert.match(html, /aria-sort="descending"/)
  assert.equal(html.match(/120,000/g)?.length, 2)
  assert.doesNotMatch(html, /240,000/)
})

test('acceptance and payment refresh the customer directory, details and metrics only under admin', () => {
  const logic = load('lib/commerce/admin-order-detail.ts')
  for (const matches of [logic.customerOrderRelatedRead, logic.paymentRelatedRead]) {
    for (const path of ['customers?buyer=repeat', 'customers/id', 'customer-metrics']) {
      assert.ok(matches('/api/admin/' + path))
    }
    assert.equal(matches('/api/admin/customers-export'), false)
    assert.equal(matches('/api/customers'), false)
  }
})
