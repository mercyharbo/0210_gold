import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { pricingRows, rateChange, watInput, matches } = load('lib/pricing/gold-pricing.ts')
const { rateFormSchema, goldRatesSchema, adminPuritiesSchema } = load('lib/validations/gold-rates.ts')
const purities = [{ karat: '18k', is_active: true }]
const now = Date.parse('2026-01-01T00:00:00Z')
const selling = {
  karat: '18k', basis: 'selling', rate: '150000.00', updated_at: new Date(now).toISOString(),
  source_label: 'Approved', revision: '00000000-0000-4000-8000-000000000001',
}
const supplier = { ...selling, rate: '110000', basis: 'supplier', revision: '00000000-0000-4000-8000-000000000002' }
const draft = { rate: '160000.25', observed_at: '2026-01-01T01:00', source_label: 'Checked' }

test('paired rates are independent and disabled, missing and expired selling rates stay separate', () => {
  const rows = pricingRows(purities, [supplier, selling], now)
  assert.equal(rows.length, 24)
  assert.equal(rows[17].selling, selling)
  assert.equal(rows[17].supplier, supplier)
  assert.equal(rows[17].status, 'Current')
  assert.equal(rows.filter((row) => matches(row, 'Disabled')).length, 23)
  assert.equal(pricingRows(purities, [supplier], now)[17].status, 'Missing')
  assert.equal(pricingRows([], [selling], now)[17].status, 'Disabled')
  const expiring = { ...selling, expires_at: new Date(now).toISOString() }
  assert.equal(pricingRows(purities, [supplier, expiring], now)[17].status, 'Expired')
  assert.equal(pricingRows(purities, [supplier, expiring], now - 1)[17].status, 'Current')
})

test('validate supported purities, uniqueness, precise NGN and WAT observation times', () => {
  assert.equal(goldRatesSchema.safeParse([selling, supplier]).success, true)
  assert.equal(goldRatesSchema.safeParse([supplier, supplier]).success, false)
  assert.equal(adminPuritiesSchema.safeParse([...purities, ...purities]).success, false)
  for (const karat of ['1k', '24k', '25k', '0k']) {
    assert.equal(goldRatesSchema.safeParse([{ ...selling, karat }]).success, ['1k', '24k'].includes(karat))
  }
  assert.equal(watInput(now), draft.observed_at)
  assert.equal(rateFormSchema.safeParse(draft).success, true)
  for (const rate of ['0', '-1', '12.234', '100000000000000', '1e2']) {
    assert.equal(rateFormSchema.safeParse({ ...draft, rate }).success, false)
  }
  for (const patch of [{ source_label: ' ' }, { observed_at: '2999-01-01T00:00' }, { observed_at: '2026-02-30T12:00' }]) {
    assert.equal(rateFormSchema.safeParse({ ...draft, ...patch }).success, false)
  }
  assert.equal(rateChange('100.00', '110.01'), '+₦10.01 (+10.01%)')
  assert.equal(rateChange('3', '2'), '-₦1.00 (-33.33%)')
  assert.equal(rateChange('99999999999999.99', '99999999999999.98'), '-₦0.01 (-0.00%)')
})

function editor(basis, existing = [selling, supplier]) {
  const calls = [], saved = [], errors = [], state = []
  let index, failure, refreshed = 0
  const stubs = {
    react: { useState: (value) => {
      const key = index++
      if (!(key in state)) state[key] = typeof value === 'function' ? value() : value
      return [state[key], (next) => { state[key] = next }]
    } },
    'react-hook-form': { useForm: () => ({
      formState: { errors: {} }, register: () => ({}), handleSubmit: (handler) => handler,
      setError: (...args) => errors.push(args),
    }) },
    '../confirm-dialog': { ConfirmDialog: 'Confirm' },
    '@/stores/hooks/use-admin-gold-pricing': { useStoreGoldPricing: () => ({ open: () => {} }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      calls.push(args)
      if (failure) throw failure
      return { data: { ...selling, basis, rate: draft.rate }, message: 'Saved.' }
    } }) },
  }
  for (const [file, names] of Object.entries({
    button: ['Button'], input: ['Input'], sheet: ['Sheet', 'SheetContent', 'SheetHeader', 'SheetTitle', 'SheetDescription'],
    field: ['Field', 'FieldLabel', 'FieldError'],
  })) {
    stubs['@/components/ui/' + file] = Object.fromEntries(names.map((name) => [name, name]))
  }
  const read = sourceLoader(stubs)
  const { RateEditor } = read('components/admin/gold-pricing/rate-editor.tsx')
  const row = pricingRows(purities, existing, now)[17]
  function render() {
    index = 0
    return RateEditor({ row, basis, blocked: false, saved: (msg) => saved.push(msg), refresh: async () => { refreshed++ } })
  }
  const submit = () => findAll(render(), (node) => node.type === 'form')[0].props.onSubmit(draft)
  const review = () => findAll(render(), (node) => node.type === 'Confirm' && node.props.isOpen)[0]?.props
  return { row, calls, saved, errors, submit, review, refreshed: () => refreshed,
    reject: (options) => { failure = new (read('lib/api/client.ts').ApiError)(options) } }
}

test('review precedes a single scoped write with the correct independent revision, including first rates', async () => {
  for (const [basis, current] of [['selling', selling], ['supplier', supplier], ['selling', null]]) {
    const ui = editor(basis, current ? [selling, supplier] : [supplier])
    ui.submit()
    assert.equal(ui.calls.length, 0)
    await ui.review().onConfirm()
    assert.deepEqual(ui.calls, [['put', '/admin/gold-rates/18k', {
      ...draft, basis, observed_at: '2026-01-01T01:00:00+01:00', expected_revision: current?.revision ?? null,
    }]])
    assert.deepEqual(ui.saved, ['Saved.'])
  }
})

test('stale revisions stop confirmation and a server conflict refreshes without success', async () => {
  const ui = editor('selling')
  ui.submit()
  ui.row.selling = { ...selling, revision: supplier.revision }
  assert.equal(ui.review(), undefined)
  assert.equal(ui.calls.length, 0)
  const rejected = editor('supplier')
  rejected.reject({ status: 409, code: 'GOLD_RATE_CHANGED', message: 'Reload.' })
  rejected.submit()
  await rejected.review().onConfirm()
  assert.equal(rejected.refreshed(), 1)
  assert.deepEqual(rejected.saved, [])
})

test('purity changes require confirmation and preserve the backend in-use refusal', async () => {
  let pending = null
  const writes = [], messages = []
  const read = sourceLoader({
    react: { useState: () => [pending, (value) => { pending = value }] },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/sheet': {
      Sheet: 'Sheet', SheetContent: 'SheetContent', SheetHeader: 'Header', SheetTitle: 'Title', SheetDescription: 'Description',
    },
    '../confirm-dialog': { ConfirmDialog: 'Confirm' },
    '@/stores/hooks/use-admin-gold-pricing': { useStoreGoldPricing: () => ({ open: () => {} }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => messages.push(args) }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      writes.push(args)
      throw new Error('Unpublish or update active products before disabling this purity.')
    } }) },
  })
  const { PurityPanel } = read('components/admin/gold-pricing/purity-panel.tsx')
  const render = () => PurityPanel({ rows: pricingRows(purities, [], now), choosing: false, blocked: false, saved: assert.fail })
  findAll(render(), (node) => node.props?.['aria-label'] === 'Disable 18k')[0].props.onClick()
  assert.equal(writes.length, 0)
  await findAll(render(), (node) => node.type === 'Confirm')[0].props.onConfirm()
  assert.deepEqual(writes, [['put', '/admin/gold-purities/18k', { is_active: false }]])
  assert.deepEqual(messages, [['Unpublish or update active products before disabling this purity.', 'failure']])
})
