import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const id = '00000000-0000-4000-8000-000000000001'
const created_at = '2026-12-28T08:00:00Z'
const sale = {
  id, reference: 'EXT-001', status: 'deposit', total: '100.01', collected: '50.01', balance_due: '50.00',
  created_at, channel: 'offline', customer: { phone: '+2348000000000', name: 'Example customer' },
  lines: [{ product_id: id, quantity: 1, line_total: '100.01',
    snapshot: { name: 'Ring', unit_price: '100.01', availability_mode: 'owned_stock', sku: null } }],
}
const staff = { actor_name: 'Example staff', actor_id: 'staff', created_at }
const detail = {
  sale, closure: null,
  payments: { page: 1, page_size: 20, total: 1, items: [
    { ...staff, id, receipt: 'IG-12', kind: 'sale', amount: '50.01' },
  ] },
}
const complete = { ...sale, status: 'completed', collected: sale.total, balance_due: '0.00' }

test('private detail route checks UUID and permission and excludes analytics', async () => {
  const load = sourceLoader({
    'next/navigation': { notFound: () => { throw Error('404') } },
    '@/components/admin/sale-detail/external-sale-detail': { ExternalSaleDetail: 'detail' },
  })
  const route = load('app/(admin)/admin/inventory/sales/[id]/page.tsx')
  const path = '/admin/inventory/sales/' + id
  const { canOpenAdminPage } = load('lib/admin/page-access.ts')
  assert.ok(canOpenAdminPage({ role: 'admin', permissions: ['inventory.view'] }, path))
  assert.ok(!canOpenAdminPage({ role: 'admin', permissions: ['inventory.record_sales'] }, path))
  assert.equal(route.metadata.robots.index, false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(path), null)
  assert.equal((await route.default({ params: Promise.resolve({ id }) })).props.id, id)
  await assert.rejects(route.default({ params: Promise.resolve({ id: 'invalid' }) }), /404/)
})

test('detail read validates balances and scopes refresh to affected inventory and product keys', () => {
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminSaleDetail: read } = load('hooks/use-admin-endpoint.ts')
  const { affectedBySale, ownedQuantity } = load('lib/admin/sale-detail.ts')
  const { key, options } = read(id, 2)
  assert.equal(key, '/api/admin/inventory/sales/' + id + '?page=2&page_size=20')
  assert.equal(read(null, 1).key, null)
  assert.equal(options.schema.safeParse(detail).success, true)
  assert.equal(options.schema.safeParse({ ...detail, sale: { ...sale, collected: '80' } }).success, false)
  assert.equal(affectedBySale(key, id, 2, true), false)
  assert.equal(affectedBySale('/api/admin/inventory/sales?page=1', id, 2, false), true)
  assert.equal(affectedBySale('/api/catalog/products', id, 2, false), false)
  assert.equal(affectedBySale('/api/catalog/products', id, 2, true), true)
  assert.equal(ownedQuantity({ lines: [...sale.lines, { quantity: 3, snapshot: { availability_mode: 'supplier' } }] }), 1)
})

test('receipt history, contact privacy, actions, closed records and loss of access', () => {
  const access = { role: 'admin', permissions: ['inventory.view'] }
  const request = { data: { data: detail } }
  const load = sourceLoader({
    'next/link': { default: 'a' },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => ({ data: { data: access } }),
      useAdminSaleDetail: () => request,
    },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
  })
  const { ExternalSaleDetail } = load('components/admin/sale-detail/external-sale-detail.tsx')
  const render = () => renderToStaticMarkup(createElement(ExternalSaleDetail, { id }))
  assert.match(render(), /IG-12/)
  assert.match(render(), /Example staff/)
  assert.doesNotMatch(render(), /Example customer|Record payment|Cancel sale/)
  access.permissions.push('inventory.record_sales')
  assert.match(render(), /Example customer/)
  assert.match(render(), /Record payment/)
  assert.match(render(), /Cancel sale/)
  request.data.data = { ...detail, sale: complete }
  assert.match(render(), /Record return/)
  assert.doesNotMatch(render(), /Record payment|Cancel sale/)
  request.data.data = { ...detail, sale: { ...complete, status: 'returned' },
    closure: { ...staff, action: 'returned', restored_quantity: 1, reason: 'Recovered piece' } }
  assert.match(render(), /Recovered piece/)
  assert.doesNotMatch(render(), /Record return|Sale actions/)
  request.error = { status: 403, message: 'Access denied.' }
  assert.doesNotMatch(render(), /IG-12|Example customer|Example staff/)
})

function editor(record, values) {
  const calls = [], state = [], saved = [], messages = []
  let cursor
  const load = sourceLoader({
    react: { useState: initial => {
      const index = cursor++
      return [state[index] ?? initial, value => { state[index] = value }]
    } },
    'react-hook-form': { FormProvider: 'provider', useForm: () => ({
      handleSubmit: fn => () => fn(values), reset: () => {},
    }) },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/dialog': Object.fromEntries(['Dialog', 'DialogContent', 'DialogTitle', 'DialogHeader',
      'DialogDescription', 'DialogFooter'].map(key => [key, key])),
    './action-fields': { CloseFields: 'close', PaymentFields: 'payment' },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: message => messages.push(message) }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      calls.push(args)
      if (calls.length === 1) throw new Error('Timeout')
      const data = args[2].action ? { ...record, status: args[2].action, balance_due: '0.00' } : complete
      return { data, message: 'Confirmed by server.' }
    } }) },
  })
  const { SaleActions } = load('components/admin/sale-detail/sale-actions.tsx')
  function render() {
    cursor = 0
    return SaleActions({ sale: record, onSaved: restore => saved.push(restore) })
  }
  const buttons = () => findAll(render(), child => child.type === 'button')
  return { calls, saved, messages, buttons, submit: () => findAll(render(), child => child.type === 'form')[0].props.onSubmit() }
}

for (const action of ['payment', 'cancelled', 'returned']) {
  test(action + ' confirms explicitly and retries the identical request after a lost response', async () => {
    const record = action === 'returned' ? complete : sale
    const ui = editor(record, { amount: '50.00', receipt: ' IG-13 ', reason: ' Recovered ', restock: action === 'payment' ? '' : 'yes' })
    ui.buttons()[action === 'cancelled' ? 1 : 0].props.onClick()
    ui.submit()
    assert.equal(ui.calls.length, 0)
    await ui.buttons().at(-1).props.onClick()
    assert.deepEqual(ui.saved, [])
    await ui.buttons().at(-1).props.onClick()
    assert.deepEqual(ui.calls[0], ui.calls[1])
    const [method, url, payload, options] = ui.calls[1]
    assert.equal(method, 'post')
    assert.equal(url, '/api/admin/inventory/sales/' + id + (action === 'payment' ? '/collections' : '/close'))
    assert.ok(options.headers['Idempotency-Key'])
    assert.deepEqual(payload, action === 'payment'
      ? { amount: '50.00', receipt: 'IG-13', expected_collected: '50.01' }
      : { action, restock: true, reason: 'Recovered', expected_collected: record.collected })
    assert.deepEqual(ui.saved, [action !== 'payment'])
    assert.equal(ui.messages.at(-1), 'Confirmed by server.')
  })
}
