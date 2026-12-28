import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const id = '00000000-0000-4000-8000-000000000001'
const line = {
  product_id: id, quantity: 1, line_total: '10.00',
  snapshot: { name: 'Chain', sku: 'NC-101', availability_mode: 'owned_stock', unit_price: '10.00' },
}
const sale = {
  id, channel: 'whatsapp', reference: 'EXT-ABC', status: 'deposit', created_at: '2026-12-20T23:00:00Z',
  customer: { name: 'Example buyer', phone: '+2341234567890' },
  total: '30.00', collected: '20.01', balance_due: '9.99',
  lines: [line, { ...line, quantity: 2, line_total: '20.00', snapshot: { ...line.snapshot, name: 'Ring' } }],
}
const page = {
  total: 1, page: 1, page_size: 20, items: [sale],
  summary: { total: '30.00', collected: '20.01', balance_due: '9.99', open_deposits: 1 },
}

test('sales filters produce scoped reads and clear selection, pagination and search on account changes', () => {
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminSaleHistory: read } = load('hooks/use-admin-endpoint.ts')
  const { useSaleHistoryUi: store } = load('stores/sale-history-ui.ts')
  const { isUserScopedKey, resetSessionUi } = load('lib/auth/client-session.ts')
  const { setPage, selectSale, setFilters } = store.getState()
  assert.equal(read(null, 1).key, null)
  setPage(2)
  selectSale(id)
  setFilters({ q: ' Ring & 1 ', status: 'returned', channel: 'whatsapp', date_from: '2026-12-20' })
  assert.equal(store.getState().page, 1)
  assert.equal(store.getState().selectedId, null)
  setFilters({ outstanding_only: true })
  assert.equal(store.getState().filters.status, '')
  const { key, options } = read(store.getState().filters, 3)
  assert.equal(key, '/api/admin/inventory/sales?page=3&page_size=20&q=Ring+%26+1&channel=whatsapp&date_from=2026-12-20&outstanding_only=true')
  assert.ok(isUserScopedKey(key))
  assert.equal(options.refreshWhenHidden, false)
  assert.equal(options.shouldRetryOnError, false)
  assert.deepEqual(options.schema.parse(page).items[0].customer, { name: 'Example buyer' })
  assert.equal(options.schema.safeParse({ ...page, summary: {} }).success, false)
  assert.equal(options.schema.safeParse({ ...page, items: [{ ...sale, lines: [] }] }).success, false)
  setFilters({ status: 'completed' })
  assert.equal(store.getState().filters.outstanding_only, false)
  setPage(3)
  selectSale(id)
  resetSessionUi()
  assert.equal(store.getState().page, 1)
  assert.equal(store.getState().selectedId, null)
  assert.equal(read(store.getState().filters, 1).key, '/api/admin/inventory/sales?page=1&page_size=20')
})

function historyUi() {
  const read = { data: { data: page } }
  const access = { role: 'admin', permissions: ['inventory.view'] }
  const calls = []
  const load = sourceLoader({
    // Static React rendering otherwise reads Zustand's server defaults after every filter change.
    '@/stores/hooks/use-sale-history': {
      useSaleFilters: () => store.getState(),
      useSalePage: () => store.getState(),
      useSaleSelection: () => store.getState(),
    },
    'next/link': { default: 'a' },
    '@/hooks/use-admin-endpoint': {
      useAdminSaleHistory: filters => { calls.push(filters); return read },
      useAdminAccess: () => ({ data: { data: access } }),
    },
  })
  const { ExternalSales } = load('components/admin/external-sales/external-sales.tsx')
  const { useSaleHistoryUi: store } = load('stores/sale-history-ui.ts')
  return { load, read, access, calls, store, render: () => renderToStaticMarkup(createElement(ExternalSales)) }
}

test('history shows multi-product totals and only exposes permitted customer and recording controls', () => {
  const { render, access, load } = historyUi()
  const html = render()
  for (const value of ['EXT-ABC', 'Chain', '+ 1 more', '3 pieces', 'WhatsApp', '₦9.99', '21 Dec 2026', 'Deposit received',
    'View details', 'Filters', 'Search by sale reference', 'Amount collected']) assert.ok(html.includes(value), value)
  assert.doesNotMatch(html, /All channels|All statuses|Outstanding balances only|type="date"|Reset filters/)
  assert.doesNotMatch(html, /Example buyer|Record sale|2341234567890/)
  access.permissions.push('inventory.record_sales')
  assert.match(render(), /Example buyer/)
  assert.match(render(), /Record sale/)
  const { SaleBreakdown } = load('components/admin/record-sale/sale-summary.tsx')
  const details = renderToStaticMarkup(createElement(SaleBreakdown, { sale }))
  assert.match(details, /Ring/)
  assert.match(details, /Chain/)
  assert.match(details, /₦20.01/)
  assert.doesNotMatch(details, /<button/)
})

test('permission loss hides cached sales and transient failures label them as stale', () => {
  const { render, read, access, calls } = historyUi()
  read.error = { status: 503, message: 'Temporary error.' }
  assert.match(render(), /Balances may be outdated/)
  assert.match(render(), /EXT-ABC/)
  for (const status of [401, 403]) {
    read.error = { status, message: 'Access denied.' }
    assert.match(render(), /Access denied\./)
    assert.doesNotMatch(render(), /EXT-ABC|₦9.99/)
  }
  delete read.error
  access.permissions = ['inventory.record_sales']
  assert.doesNotMatch(render(), /EXT-ABC|Example buyer/)
  assert.equal(calls.at(-1), null)
})

test('invalid dates pause reads and empty pages allow returning to the first page', () => {
  const { render, read, store, calls } = historyUi()
  store.getState().setFilters({ date_from: '2026-12-22', date_to: '2026-12-20' })
  assert.match(render(), /Filters \(2\)/)
  assert.equal(calls.at(-1), null)
  assert.doesNotMatch(render(), /EXT-ABC/)
  store.getState().setFilters({ date_to: '2026-12-22' })
  read.data = { data: { ...page, total: 0, items: [] } }
  assert.match(render(), /No sales match your filters/)
  read.data.data = { ...page, page: 3, items: [] }
  assert.match(render(), /Go to first page/)
})

test('history is private, has loading feedback and produces no analytics page event', () => {
  const { load } = historyUi()
  const root = 'app/(admin)/admin/inventory/sales/'
  const { metadata } = load(root + 'page.tsx')
  assert.equal(metadata.robots.index, false)
  assert.equal(metadata.robots.follow, false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/admin/inventory/sales'), null)
  assert.match(renderToStaticMarkup(createElement(load(root + 'loading.tsx').default)), /Loading external sales/)
})
