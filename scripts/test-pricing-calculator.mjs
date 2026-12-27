import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { defaults, estimateForm, estimateSchema } = load('lib/validations/pricing-calculator.ts')
const { estimatePayload } = load('lib/pricing/estimate.ts')
const { Summary } = load('components/admin/gold-pricing/calculator/summary.tsx')
const base = { ...defaults, supplier_cost: '500000' }

test('direct quote excludes hidden fields and keeps zero fees and editable target', () => {
  const body = estimatePayload(estimateForm.parse({
    ...base, workmanship: '5000', supplier_rate: '1000', selling_price: '9000', discount_percent: '5',
  }))
  assert.equal(body.workmanship, '0')
  assert.equal(body.target_contribution_percent, '10')
  assert.equal(body.payment_fee_percent, '0')
  assert.equal(body.payment_fee_cap, null)
  for (const field of ['supplier_rate', 'selling_price', 'discount_percent', 'karat']) {
    assert.equal(field in body, false)
  }
})

test('saved and manual scenarios never reuse the supplier total or send both rates', () => {
  const values = {
    ...base, source: 'saved', karat: '18k', supplier_revision: 'reviewed', supplier_rate: '123456.25',
    weight_grams: '2.125', mode: 'profit', selling_price: '300000', workmanship_included: false, workmanship: '500',
  }
  const saved = estimatePayload(estimateForm.parse(values))
  assert.equal(saved.supplier_revision, 'reviewed')
  assert.equal(saved.supplier_rate, undefined)
  assert.equal(saved.supplier_cost, undefined)
  assert.equal(saved.workmanship, '500')
  assert.equal(saved.selling_price, 300000)
  const manual = estimatePayload(estimateForm.parse({ ...values, source: 'manual' }))
  assert.equal(manual.supplier_revision, undefined)
  assert.equal(manual.supplier_rate, '123456.25')
  assert.equal(manual.weight_grams, '2.125')
})

test('only the active discount is submitted', () => {
  const values = { ...base, mode: 'discount', selling_price: '700000', discount_amount: '50000', discount_percent: '5' }
  const percentage = estimatePayload(estimateForm.parse(values))
  assert.equal(percentage.discount_amount, undefined)
  assert.equal(percentage.discount_percent, '5')
  const fixed = estimatePayload(estimateForm.parse({ ...values, discountType: 'amount' }))
  assert.equal(fixed.discount_amount, 50000)
  assert.equal(fixed.discount_percent, undefined)
})

test('invalid fees, mixed costs and impossible scenarios are blocked', () => {
  for (const changes of [
    { supplier_cost: '0' }, { packaging: '-1' }, { target_contribution_percent: '100' },
    { payment_fee_percent: '90' }, { payment_fee_cap: '0' }, { workmanship_included: false },
    { mode: 'discount', selling_price: '1', discountType: 'amount', discount_amount: '1' },
    { mode: 'profit', selling_price: '1.01' }, { source: 'saved', weight_grams: '1', karat: '18k' },
    { source: 'manual', weight_grams: '2.1234', karat: '18k', supplier_rate: '100' },
  ]) assert.equal(estimateForm.safeParse({ ...base, ...changes }).success, false)
})

test('loss and comparison are rendered from verified server figures', () => {
  const result = estimateSchema.parse({
    mode: 'profit', currency: 'NGN', supplier_cost: '100', order_costs: '100', status: 'loss',
    estimated_payment_fee: '0', estimated_contribution: '-50', contribution_percent: '-100',
    proposed_total: 112, break_even: 100, evaluated_total: 50, target_percent: '10',
    original_price: 50, discount: 0, warnings: ['Loss warning'], current_rate: '125',
    current: { total: 125, fee: '0', contribution: '25', percent: '20', status: 'target_met' },
  })
  const tree = Summary({ result })
  const values = findAll(tree, (node) => node.props?.value).map((node) => node.props.value)
  assert.ok(values.includes('-₦50.00'))
  assert.ok(values.includes('₦25.00'))
  assert.equal(estimateSchema.safeParse({ ...result, current_rate: null }).success, false)
  assert.equal(estimateSchema.safeParse({ ...result, estimated_payment_fee: 'NaN' }).success, false)
})
