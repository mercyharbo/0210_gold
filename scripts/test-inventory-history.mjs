import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const id = '00000000-0000-4000-8000-000000000001'
const history = {
  page: 1, page_size: 20, total: 1, pieces_in: 0, pieces_out: 2,
  items: [{ id, product_id: id, product_name: 'Bracelet', sku: '0210-BR-0001', actor_name: 'Example staff',
    stock_before: 5, stock_after: 3, kind: 'sale', sale_id: id, sale_reference: 'IG-42', amount: '500.00',
    receipt: 'RC-1', reason: 'Recorded', created_at: '2026-12-01T12:00:00Z' }],
}
const channels = ['website', 'offline', 'instagram', 'whatsapp'].map(channel => ({
  channel, gross_collected: '150.50', receipts: 1, basis: channel === 'website' ? 'bachs_verified' : 'staff_recorded',
}))

test('private history route allows either grant, with no analytics or indexing', () => {
  const load = sourceLoader()
  const path = '/admin/inventory/history'
  const { canOpenAdminPage } = load('lib/admin/page-access.ts')
  for (const grant of ['inventory.view', 'inventory.reports', 'inventory.adjust', 'inventory.record_sales']) {
    assert.equal(canOpenAdminPage({ role: 'admin', permissions: [grant] }, path),
      ['inventory.view', 'inventory.reports'].includes(grant))
  }
  assert.equal(load('app/(admin)/admin/inventory/history/page.tsx').metadata.robots.index, false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(path), null)
})

test('movement search resets paging, safely escapes terms and clears report state at logout', () => {
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminMovements, useAdminCollections } = load('hooks/use-admin-endpoint.ts')
  const { useInventoryHistoryUi: store } = load('stores/inventory-history-ui.ts')
  const { monthToDate } = load('lib/admin/inventory-history.ts')
  const period = monthToDate(new Date('2026-12-31T23:05:00Z'))
  assert.deepEqual(period, { date_from: '2027-01-01', date_to: '2027-01-01' })
  store.getState().setPage(4)
  store.getState().setFilters({ q: ' A & B ', kind: 'sale' })
  store.getState().setPeriod(period)
  const { filters, page } = store.getState()
  const read = useAdminMovements(filters, page)
  assert.equal(read.key, '/api/admin/inventory/movements?page=1&page_size=20&q=A+%26+B&kind=sale')
  assert.equal(useAdminMovements(null, 1).key, null)
  assert.equal(useAdminCollections(null).key, null)
  assert.equal(useAdminCollections(period).key, '/api/admin/inventory/channels?date_from=2027-01-01&date_to=2027-01-01')
  assert.ok(read.options.schema.safeParse(history).success)
  assert.ok(!read.options.schema.safeParse({ ...history, pieces_in: -1 }).success)
  const schema = useAdminCollections(period).options.schema
  assert.ok(schema.safeParse(channels).success)
  assert.ok(!schema.safeParse([channels[0], ...channels.slice(0, 3)]).success)
  assert.ok(!schema.safeParse(channels.map(row => ({ ...row, basis: 'staff_recorded' }))).success)
  load('lib/auth/client-session.ts').resetSessionUi()
  assert.equal(store.getState().period, null)
  assert.equal(store.getState().filters.q, '')
})

test('report and movement permissions keep reads and cached responses separate', () => {
  const access = { role: 'admin', permissions: ['inventory.view'] }
  const movements = { data: { data: history } }
  const collections = { data: { data: channels } }
  let movementKey, reportKey
  const load = sourceLoader({
    'next/link': { default: 'a' },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => ({ data: { data: access } }),
      useAdminMovements: key => { movementKey = key; return movements },
      useAdminCollections: key => { reportKey = key; return collections },
    },
  })
  const { InventoryHistory } = load('components/admin/inventory-history/inventory-history.tsx')
  const render = () => renderToStaticMarkup(createElement(InventoryHistory))
  const page = render()
  assert.match(page, /0210-BR-0001/)
  assert.match(page, /Example staff/)
  assert.match(page, /IG-42/)
  assert.match(page, /₦500.00/)
  assert.match(page, /Search product/)
  assert.doesNotMatch(page, /₦150.50|Movement type|Receipt date|Channel collections/)
  assert.equal(reportKey, null)
  movements.error = { status: 403, message: 'Denied' }
  assert.doesNotMatch(render(), /Example staff/)
  access.permissions = ['inventory.reports']
  const report = render()
  assert.match(report, /₦150.50/)
  assert.match(report, /Verified by Bachs/)
  assert.doesNotMatch(report, /Example staff|Search product/)
  assert.equal(movementKey, null)
  assert.ok(reportKey.date_from)
  collections.error = { status: 403, message: 'Denied' }
  assert.doesNotMatch(render(), /₦150.50/)
})
