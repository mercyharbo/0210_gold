import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const category = { name: 'Bracelets', slug: 'bracelets' }
const pieces = { physical: 8, reserved: 2, available: 6 }
const gold = {
  id: 'option', sku: null, size: null, color: null, karat: '18k',
  weight_grams: '1.000', max_weight_grams: 10, ...pieces,
}
const bracelet = {
  id: 'bracelet', name: 'Beaded bracelet', sku: '0210-BR-0001', status: 'draft', category,
  availability_mode: 'owned_stock', availability: 'in_stock', ...pieces, options: [gold],
}
const supplier = {
  ...bracelet, id: 'chain', name: 'Chain bracelet', sku: null, status: 'active',
  availability_mode: 'supplier', availability: 'supplier_unavailable', options: [],
  physical: null, reserved: null, available: null,
}
const page = {
  as_of: '2026-12-27T12:00:00Z', items: [bracelet, supplier], categories: [category],
  total: 2, page: 1, page_size: 20,
  summary: { ...pieces, low_stock_products: 0, out_of_stock_products: 0, supplier_products: 1 },
}

test('inventory filters are server-side, escaped, reset pagination and clear on logout', () => {
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminInventory: read } = load('hooks/use-admin-endpoint.ts')
  const { useAdminInventoryUi: store } = load('stores/admin-inventory-ui.ts')
  const { isUserScopedKey, resetSessionUi } = load('lib/auth/client-session.ts')
  const { affectedCatalogKey } = load('lib/catalog/cache.ts')
  const { setPage, setFilters } = store.getState()
  setPage(3)
  setFilters({ q: ' BR & 1 ', category: category.slug, availability_mode: 'owned_stock', availability: 'low_stock' })
  const { page: current, filters } = store.getState()
  assert.equal(current, 1)
  const { key, options } = read(filters, current)
  assert.equal(key, '/api/admin/inventory/stock?page=1&page_size=20&q=BR+%26+1&category=bracelets&availability_mode=owned_stock&availability=low_stock')
  assert.equal(options.schema.safeParse(page).success, true)
  assert.equal(options.shouldRetryOnError, false)
  assert.ok(isUserScopedKey(key))
  assert.ok(affectedCatalogKey(key, 'products'))
  assert.ok(affectedCatalogKey(key, 'categories'))
  assert.ok(!affectedCatalogKey(key, 'banners'))
  setFilters({ availability_mode: 'supplier' })
  assert.equal(store.getState().filters.availability, '')
  setPage(2)
  resetSessionUi()
  assert.equal(store.getState().page, 1)
  assert.equal(read(store.getState().filters, 1).key, '/api/admin/inventory/stock?page=1&page_size=20')
})

test('the read boundary rejects invented supplier counts, missing owned counts and malformed options', () => {
  const { inventorySchema } = sourceLoader()('lib/validations/admin-inventory.ts')
  assert.equal(inventorySchema.safeParse(page).success, true)
  for (const row of [
    { ...supplier, physical: 0 }, { ...bracelet, available: null }, { ...bracelet, reserved: -1 },
    { ...supplier, options: [gold] }, { ...bracelet, options: [{ ...gold, weight_grams: null }] },
    { ...bracelet, availability: 'supplier_available' },
  ]) {
    assert.equal(inventorySchema.safeParse({ ...page, items: [row] }).success, false)
  }
})

function inventoryUi() {
  const read = { data: { data: page }, mutate: async () => {} }
  const access = { role: 'admin', permissions: ['inventory.view'] }
  const load = sourceLoader({
    'next/link': { default: (props) => createElement('a', { ...props, prefetch: undefined }) },
    '@/hooks/use-admin-endpoint': {
      useAdminInventory: () => read,
      useAdminAccess: () => ({ data: { data: access } }),
    },
  })
  const { AdminInventory } = load('components/admin/inventory/admin-inventory.tsx')
  return { load, read, access, render: () => renderToStaticMarkup(createElement(AdminInventory)) }
}

test('inventory renders real controls, six metrics and supplier states, respecting separate product access', () => {
  const { render, access } = inventoryUi()
  const html = render()
  assert.match(html, /Beaded bracelet/)
  assert.match(html, /Supplier-backed/)
  assert.match(html, /Unavailable/)
  assert.match(html, /Show options for Beaded bracelet/)
  assert.match(html, /Filters/)
  assert.doesNotMatch(html, /All categories|All sources|All statuses|Reset filters/)
  assert.match(html, /Search inventory by product name/)
  assert.match(html, /WAT/)
  assert.equal(html.match(/<dd /g).length, 9) // Six totals plus three owned breakdown values on mobile.
  assert.doesNotMatch(html, /href="\/admin\/products/)
  access.permissions.push('products.view')
  assert.match(render(), /href="\/admin\/products\/bracelet"/)
})

test('access failures hide all cached stock while transient failures label stale results and permit retry', () => {
  const { read, render } = inventoryUi()
  for (const status of [401, 403]) {
    read.error = { status, message: 'Access denied.' }
    assert.match(render(), /Access denied\./)
    assert.doesNotMatch(render(), /Beaded bracelet|Physical pieces|Search inventory by product name/)
  }
  read.error = { status: 503, message: 'Service unavailable.' }
  assert.match(render(), /Counts may be outdated/)
  assert.match(render(), /Service unavailable\./)
  assert.match(render(), /Try again/)
  assert.match(render(), /Beaded bracelet/)
})

test('record-sale actions respect grants and preselect only available active inventory', () => {
  const { read, render, access } = inventoryUi()
  read.data = { data: { ...page, items: [
    bracelet, supplier,
    { ...bracelet, id: 'active', status: 'active' },
    { ...bracelet, id: 'archived', status: 'archived' },
    { ...bracelet, id: 'sold', status: 'active', availability: 'out_of_stock', available: 0 },
    { ...supplier, id: 'offsite', availability: 'supplier_available' },
  ] } }
  assert.doesNotMatch(render(), /record-sale/)
  access.permissions.push('inventory.record_sales')
  const html = render()
  assert.match(html, /href="\/admin\/inventory\/record-sale"/)
  assert.equal(html.match(/record-sale\?product_id=/g).length, 2)
  assert.match(html, /record-sale\?product_id=active"/)
  assert.match(html, /record-sale\?product_id=offsite"/)
  assert.match(html, /aria-label="Record sale for Beaded bracelet"/)
  assert.doesNotMatch(html, /href="\/admin\/products/)
  read.error = { status: 403, message: 'Access denied.' }
  assert.doesNotMatch(render(), /record-sale/)
})

test('loading, empty, out-of-range pages and pagination are distinguishable', () => {
  const { render, read } = inventoryUi()
  read.data = undefined
  read.isValidating = true
  assert.match(render(), /Loading inventory/)
  read.isValidating = false
  read.data = { data: { ...page, total: 0, items: [] } }
  assert.match(render(), /No products yet/)
  read.data = { data: { ...page, page: 3, items: [] } }
  assert.match(render(), /Go to first page/)
  read.data = { data: { ...page, total: 22 } }
  assert.match(render(), /Page 1 of 2/)
})

test('adjustments require a separate grant and only appear for owned inventory', () => {
  const { render, access } = inventoryUi()
  assert.doesNotMatch(render(), /Adjust stock/)
  access.permissions.push('inventory.adjust')
  assert.match(render(), /Adjust stock for Beaded bracelet/)
  assert.doesNotMatch(render(), /Adjust stock for Chain bracelet/)
})

test('option rows toggle by keyboard-accessible button and preserve exact weights, ranges and variant SKUs', () => {
  let expanded = false
  const load = sourceLoader({
    react: { useId: () => 'options', useState: () => [expanded, (value) => { expanded = value }] },
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => ({}) },
    '@/stores/hooks/use-admin-inventory': { useStoreAdminInventory: () => ({}) },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/table': { Table: 'table', TableBody: 'tbody', TableRow: 'tr', TableCell: 'td',
      TableHeader: 'thead', TableHead: 'th' },
  })
  const { InventoryTable } = load('components/admin/inventory/inventory-table.tsx')
  const tree = InventoryTable({ items: [bracelet] })
  const row = findAll(tree, (node) => node.props?.product === bracelet)[0]
  const render = () => row.type(row.props)
  const toggle = () => findAll(render(), (node) => node.type === 'button')[0]
  assert.equal(toggle().props['aria-expanded'], false)
  toggle().props.onClick()
  assert.equal(toggle().props['aria-expanded'], true)
  assert.equal(toggle().props['aria-controls'], 'options')
  assert.ok(findAll(render(), (node) => node.props?.id === 'options').length)
  const { InventoryOptions } = sourceLoader()('components/admin/inventory/inventory-options.tsx')
  const details = (option) => renderToStaticMarkup(createElement(InventoryOptions, {
    product: { ...bracelet, options: [option] },
  }))
  assert.match(details(gold), /18K · 1–10 g/)
  assert.match(details({ ...gold, weight_grams: '7.140', max_weight_grams: null }), /18K · 7.14 g/)
  assert.match(details({ ...pieces, id: 's', sku: '0210-TS-0001-01', size: 'S', color: 'Black' }), /0210-TS-0001-01/)
})
