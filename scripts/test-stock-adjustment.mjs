import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { adjustmentBody, affectedByAdjustment, matchesAdjustment } = load('lib/admin/stock-adjustment.ts')
const id = '00000000-0000-4000-8000-000000000001'
const option = { id: '00000000-0000-4000-8000-000000000002', physical: 4, reserved: 1, available: 3,
  karat: '18k', weight_grams: '1', max_weight_grams: 20 }
const product = { id, availability_mode: 'owned_stock', physical: 10, reserved: 4, available: 6, options: [] }
const values = { option: '', action: 'receipt', quantity: '2', code: 'received', notes: ' Verified ' }
const body = adjustmentBody(product, values)
const movement = { id, product_id: id, kind: 'receipt', reason_code: 'received', stock_before: 10, stock_after: 12 }

test('receipts, corrections and optional notes map to the API and enforce compatible reasons', () => {
  assert.deepEqual(body, { product_id: id, kind: 'receipt', change: 2, reason_code: 'received',
    expected_stock: 10, reason: 'Verified' })
  for (const changes of [{ quantity: '0' }, { quantity: '1.5' }, { quantity: '-2' }, { quantity: '2147483640' },
    { code: '' }, { code: 'other', notes: ' ' }, { code: 'damaged' }, { action: 'increase', code: 'stolen' }]) {
    assert.equal(adjustmentBody(product, { ...values, ...changes }), null)
  }
  assert.equal(adjustmentBody(product, { ...values, code: 'recovered', action: 'increase' }).change, 2)
  assert.equal(adjustmentBody({ ...product, availability_mode: 'supplier' }, values), null)
})

test('shared ranges and variants protect unexpired reservations at both levels', () => {
  const range = { ...product, options: [option] }
  const decrease = { ...values, action: 'decrease', code: 'missing', option: option.id, quantity: '3' }
  assert.equal(adjustmentBody(range, values), null)
  assert.equal(adjustmentBody(range, { ...decrease, quantity: '4' }), null)
  assert.equal(adjustmentBody({ ...range, available: 2 }, decrease), null)
  const gold = adjustmentBody(range, decrease)
  assert.equal(gold.change, -3)
  assert.equal(gold.gold_option_id, option.id)
  assert.equal(gold.expected_option_stock, 4)
  const variant = adjustmentBody({ ...product, options: [{ ...option, karat: null }] }, decrease)
  assert.equal(variant.variant_id, option.id)
  assert.ok(!variant.gold_option_id)
  const { StockPreview } = load('components/admin/inventory/adjustment-fields.tsx')
  const html = renderToStaticMarkup(createElement(StockPreview, { product: range, values: decrease }))
  assert.match(html, /→ 1/)
  assert.match(html, /→ 0/)
  assert.match(html, /10 → 7/)
})

test('saved movement and related caches must match the operation', () => {
  assert.ok(matchesAdjustment(movement, body))
  assert.ok(!matchesAdjustment({ ...movement, stock_after: 13 }, body))
  assert.ok(!matchesAdjustment({ ...movement, variant_id: option.id }, body))
  assert.throws(() => matchesAdjustment({}, body))
  for (const key of ['/api/catalog/products', '/api/admin/inventory/stock?page=2',
    '/api/admin/inventory/sale-products?page=1', '/api/admin/products/' + id, '/api/admin/overview?']) {
    assert.ok(affectedByAdjustment(key))
  }
  assert.ok(!affectedByAdjustment('/api/admin/customers'))
})

function sheet() {
  const calls = [], state = [], messages = [], selection = []
  let cursor
  const props = { product, refresh: async () => true }
  const stub = sourceLoader({
    react: { useState: initial => {
      const index = cursor++
      return [state[index] ?? initial, value => { state[index] = value }]
    } },
    'react-hook-form': { FormProvider: 'provider', useForm: () => ({ handleSubmit: fn => () => fn(values) }) },
    swr: { useSWRConfig: () => ({ mutate: async () => {} }) },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/sheet': Object.fromEntries(['Sheet', 'SheetContent', 'SheetTitle', 'SheetHeader',
      'SheetDescription', 'SheetFooter'].map(key => [key, key])),
    './adjustment-fields': { AdjustmentInputs: 'fields', StockPreview: 'preview' },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: message => messages.push(message) }) },
    '@/stores/hooks/use-admin-inventory': { useStoreAdminInventory: () => ({ selectAdjustment: id => selection.push(id) }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      calls.push(args)
      if (calls.length === 1) throw new Error('Timeout')
      return { data: movement, message: 'Saved by API.' }
    } }) },
  })
  const { AdjustmentSheet } = stub('components/admin/inventory/adjustment-sheet.tsx')
  function render() {
    cursor = 0
    return AdjustmentSheet(props)
  }
  const confirm = () => findAll(render(), node => node.type === 'button').at(-1).props
  const submit = () => findAll(render(), node => node.type === 'form')[0].props.onSubmit()
  return { props, calls, messages, selection, submit, confirm }
}

test('review blocks changes to the displayed stock before confirmation', async () => {
  const ui = sheet()
  ui.submit()
  ui.props.product = { ...product, reserved: 6, available: 4 }
  assert.equal(ui.confirm().disabled, true)
  await ui.confirm().onClick()
  assert.equal(ui.calls.length, 0)
})

test('retry reuses the reviewed request after timeout even if the updated product left the results', async () => {
  const ui = sheet()
  ui.submit()
  assert.equal(ui.calls.length, 0)
  await ui.confirm().onClick()
  assert.deepEqual(ui.selection, [])
  ui.props.product = undefined
  ui.props.refresh = async () => { throw new Error('offline') }
  await ui.confirm().onClick()
  assert.deepEqual(ui.calls[0], ui.calls[1])
  assert.deepEqual(ui.calls[0].slice(0, 3), ['post', '/api/admin/inventory/adjustments', body])
  assert.ok(ui.calls[0][3].headers['Idempotency-Key'])
  assert.deepEqual(ui.selection, [null])
  assert.equal(ui.messages.at(-2), 'Saved by API.')
  assert.match(ui.messages.at(-1), /Stock was saved/)
})
