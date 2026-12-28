import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { amounts, salePayload, saleField } = load('lib/admin/sale-draft.ts')
const { saleSelection, initialChoice, selectionKey } = load('lib/admin/sale-selection.ts')
const { reviewedLines, receiptSchema } = load('lib/validations/admin-sales.ts')
const id = '00000000-0000-4000-8000-000000000001'
const option = '00000000-0000-4000-8000-000000000002'
const product = {
  id, name: 'Ring', variants: [], sizes: [], colors: [], gold_karats: [], images: [],
  availability_mode: 'owned_stock', available_stock: 4, gold_options: [],
}
const line = saleSelection(product, { ...initialChoice(product), quantity: '3' }).draft('100.01')
const draft = {
  channel: 'instagram', receipt: ' receipt-1 ', name: ' ', phone: '', email: '',
  lines: [line], payment: 'deposit', amount: '300.02',
}
const quote = {
  currency: 'NGN',
  items: [{ ...line.item, availability_mode: 'owned_stock', unit_price: '150.00' }],
}
const receipt = {
  id, reference: 'EXT-123', channel: 'instagram', status: 'deposit', created_at: '2026-12-28T07:00:00Z',
  total: '300.03', collected: '300.02', balance_due: '0.01',
  lines: [{
    ...line.item, line_total: '300.03',
    snapshot: { name: 'Ring', sku: null, unit_price: '100.01', availability_mode: 'owned_stock' },
  }],
}

test('exact amounts, deposit boundaries, optional contact and restricted payload', () => {
  assert.deepEqual(amounts(draft), {
    valid: true, total: '300.03', collected: '300.02', balance_due: '0.01', depositValid: true, units: 3,
  })
  for (const amount of ['0', '-1', '300.03', '300.04', '1.001', '1e2']) {
    assert.equal(amounts({ ...draft, amount }).depositValid, false)
  }
  assert.equal(amounts({ ...draft, lines: [{ ...line, unit_price: '9999999999999999.99' }] }).valid, false)
  assert.deepEqual(salePayload(draft, 'EXT-1'), {
    reference: 'EXT-1', receipt: 'receipt-1', channel: 'instagram', amount: '300.02',
    items: [{ item: line.item, unit_price: '100.01', availability_mode: 'owned_stock' }],
  })
  const full = salePayload({ ...draft, payment: 'full', name: ' Ada ', lines: [line, { ...line, unit_price: '0.01' }] }, 'R')
  assert.deepEqual(full.customer, { name: 'Ada' })
  assert.equal(full.amount, '300.06')
  assert.equal(saleField('body.SaleBatch.items.2.item.quantity'), 'lines.2.item.quantity')
  assert.equal(saleField('SaleBatch.customer.name'), 'name')
})

test('shared stock, fractional gold ranges, variants and supplier availability', () => {
  const gold = {
    ...product, uses_gold_options: true,
    gold_options: [{ id: option, karat: '9k', max_weight_grams: 7, available_stock: 2 }],
  }
  const choose = weight => saleSelection(gold, { ...initialChoice(gold), weight, quantity: '3' })
  assert.equal(choose('7.01').weightValid, false)
  assert.equal(choose('3.1234').weightValid, false)
  assert.equal(choose('3.125').weightValid, true)
  assert.equal(choose('3.125').quantityValid, false)
  const key = weight => selectionKey(choose(weight).draft('10').item)
  assert.equal(key('3.1'), key('3.100'))
  assert.notEqual(key('3.1'), key('3.11'))
  const variant = { ...product, variant_revision: 1, variants: [{ id: option, size: 'S', available_stock: 2 }] }
  assert.equal(saleSelection(variant, initialChoice(variant)).draft('5').item.variant_id, option)
  const supplier = { ...product, availability_mode: 'supplier', supplier_available: false }
  assert.equal(saleSelection(supplier, initialChoice(supplier)).available, false)
  assert.equal(saleSelection(product, { ...initialChoice(product), quantity: '5' }).quantityValid, false)
})

test('review updates comparison only and rejects missing or changed selections', () => {
  const [checked] = reviewedLines(quote, [line])
  assert.equal(checked.websitePrice, '150.00')
  assert.equal(checked.unit_price, '100.01')
  assert.equal(reviewedLines(quote, [line, line]), null)
  assert.equal(reviewedLines(quote, [{ ...line, availability_mode: 'supplier' }]), null)
  assert.equal(reviewedLines(quote, [{ ...line, item: { ...line.item, variant_id: option } }]), null)
})

test('receipt renders server totals without an inventory link for sales-only staff', () => {
  const { SavedSale } = sourceLoader({
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => ({}) },
    './sale-fields': { channels: { instagram: 'Instagram' } },
  })('components/admin/record-sale/sale-summary.tsx')
  const html = renderToStaticMarkup(createElement(SavedSale, { sale: receiptSchema.parse(receipt) }))
  for (const text of ['Deposit received', 'Instagram', 'EXT-123', 'Ring', '₦0.01', 'Record another sale']) {
    assert.ok(html.includes(text))
  }
  assert.doesNotMatch(html, /Return to inventory/)
  assert.equal(receiptSchema.safeParse({ ...receipt, lines: [] }).success, false)
})

test('lost response retries identical payload and key, then refresh failures preserve success', async () => {
  const calls = [], messages = [], state = []
  let cursor = 0
  const ui = sourceLoader({
    react: { useState: initial => {
      const key = cursor++
      return [state[key] ?? initial, value => { state[key] = value }]
    } },
    'react-hook-form': {
      FormProvider: 'provider', useWatch: () => [draft.lines, draft.payment, draft.amount],
      useForm: () => ({ formState: {}, handleSubmit: fn => () => fn(draft) }),
    },
    swr: { useSWRConfig: () => ({ mutate: async () => { throw new Error('offline') } }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => messages.push(args) }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      calls.push(args)
      if (args[1] === '/api/cart/quote') return { data: quote }
      if (calls.length === 2) throw new Error('timeout')
      return { data: { ...receipt, reference: args[2].reference }, message: 'Saved by server' }
    } }) },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'header' },
    '@/components/ui/button': { Button: 'button' },
    './sale-fields': { SaleFields: 'fields' }, './sale-lines': { SaleLines: 'lines' },
    './sale-summary': { SaleSummary: 'summary', SavedSale: 'saved' }, './sale-review': { SaleReview: 'review' },
  })('components/admin/record-sale/record-sale.tsx')
  function render() {
    cursor = 0
    const node = ui.RecordSale({}).props.children[1]
    return node.type === 'saved' ? node : node.type(node.props)
  }
  const props = type => findAll(render(), child => child.type === type)[0].props
  await props('form').onSubmit()
  assert.deepEqual(calls[0], ['post', '/api/cart/quote', { items: [line.item] }])
  await props('review').confirm()
  assert.equal(props('review').review.uncertain, true)
  await props('review').confirm()
  assert.deepEqual(calls[1], calls[2])
  assert.equal(calls[1][1], '/api/admin/inventory/sales')
  assert.ok(calls[1][3].headers['Idempotency-Key'])
  assert.equal(render().props.sale.balance_due, '0.01')
  assert.deepEqual(messages.slice(-2).map(row => row[1]), ['success', 'warning'])
  assert.equal(messages.at(-2)[0], 'Saved by server')
})
