import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { proposalFor, sameSelection, remaining } = load('lib/pricing/market.ts')
const { needsReview } = load('lib/pricing/gold-pricing.ts')
const { proposalForm, previewSchema, marketSchema } = load('lib/validations/gold-market.ts')
const date = '2026-12-27T09:00:00Z'
const expiry = '2026-12-29T09:00:00Z'
const identity = {
  karat: '18k',
  observation_id: '00000000-0000-4000-8000-000000000001',
  expected_revision: null,
  supplier_revision: '00000000-0000-4000-8000-000000000002',
}
const row = {
  ...identity, rate: '112500.00', supplier_rate: '120000.00', selling_rate: null, suggested_rate: '138000.00',
  supplier_observed_at: date, selling_expires_at: null,
}
const values = { basis: 'supplier', markup_percent: '15', custom_rate: '111' }

test('market data is validated, including independent supplier and selling identifiers', () => {
  const data = {
    gold_at: date, fx_at: date, expires_at: expiry, usd_per_ounce: '3110.34768', ngn_per_usd: '1500',
    default_markup_percent: '15', reference_24k: '150000.00', choices: [row],
  }
  assert.equal(marketSchema.safeParse(data).success, true)
  assert.equal(marketSchema.safeParse({ ...data, choices: [row, row] }).success, false)
  for (const key of ['observation_id', 'supplier_revision', 'expected_revision']) {
    assert.equal(sameSelection(row, { ...identity, [key]: 'changed' }), false)
  }
  assert.equal(sameSelection(row, identity), true)
})

test('markup is never submitted with a custom rate and missing cost requires an explicit method', () => {
  assert.deepEqual(proposalFor(row, values), { ...identity, basis: 'supplier', markup_percent: '15' })
  assert.deepEqual(proposalFor(row, { ...values, basis: 'custom' }), { ...identity, basis: 'custom', custom_rate: '111' })
  for (const patch of [{ basis: '' }, { markup_percent: '0' }, { markup_percent: '100.01' }, { basis: 'custom', custom_rate: '' }]) {
    assert.equal(proposalForm.safeParse({ ...values, ...patch }).success, false)
  }
})

test('selling warning starts at 24 hours and ends at the 48 hour cutoff', () => {
  const due = Date.parse(date) + 86400000
  assert.equal(needsReview(expiry, due - 1), false)
  assert.equal(needsReview(expiry, due), true)
  assert.equal(needsReview(null, due), false)
  assert.equal(needsReview(expiry, Date.parse(expiry)), false)
  assert.equal(remaining(expiry, due), '24h 0m left')
  assert.equal(remaining(expiry, Date.parse(expiry)), 'Expired')
})

function confirmation() {
  let accepted = false
  const writes = [], saved = [], actions = []
  const preview = previewSchema.parse({
    proposal: proposalFor(row, { ...values, basis: 'custom', custom_rate: '112500' }),
    selling_rate: '112500', gross_spread: '-7500', warnings: ['Below cost'], change: null, change_percent: null,
  })
  const request = { execute: async (...args) => {
    writes.push(args)
    if (request.failure) throw request.failure
    return { message: 'Approved.', data: {
      basis: 'selling', rate: '112500.00', karat: '18k', expires_at: expiry, updated_at: date, source_label: 'Reviewed',
      revision: '00000000-0000-4000-8000-000000000003',
    } }
  } }
  const read = sourceLoader({
    react: { useState: () => [accepted, (value) => { accepted = value }] },
    '@/components/ui/button': { Button: 'Button' },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (message) => actions.push(message) }) },
    '@/hooks/use-api-request': { useApiRequest: () => request },
  })
  const { MarketConfirmation } = read('components/admin/gold-pricing/market/market-confirmation.tsx')
  function render(blocked = false) {
    return MarketConfirmation({
      preview, blocked, edit: () => actions.push('edit'), refresh: async () => actions.push('refresh'),
      setApproving: () => {}, saved: (message) => saved.push(message),
    })
  }
  const approve = (blocked) => findAll(render(blocked), (node) => node.type === 'Button')[0].props
  const accept = () => findAll(render(), (node) => node.type === 'input')[0].props.onChange({ target: { checked: true } })
  return { request, saved, actions, writes, preview, approve, accept, ApiError: read('lib/api/client.ts').ApiError }
}

test('approval is blocked until acknowledged, sends only the reviewed proposal and exact final rate', async () => {
  const ui = confirmation()
  assert.equal(ui.approve().disabled, true)
  await ui.approve().onClick()
  assert.equal(ui.writes.length, 0)
  ui.accept()
  assert.equal(ui.approve(true).disabled, true)
  assert.equal(ui.approve().disabled, false)
  await ui.approve().onClick()
  assert.deepEqual(ui.writes, [['post', '/admin/gold-market/approve', {
    ...ui.preview.proposal, confirmed_rate: '112500', acknowledge_warnings: true,
  }]])
  assert.deepEqual(ui.saved, ['Approved.'])
})

test('conflicting rate forces a new preview with backend feedback', async () => {
  const ui = confirmation()
  ui.request.failure = new ui.ApiError({ status: 409, code: 'GOLD_RATE_CHANGED', message: 'Changed.' })
  ui.accept()
  await ui.approve().onClick()
  assert.deepEqual(ui.saved, [])
  assert.deepEqual(ui.actions, ['Changed.', 'edit', 'refresh'])
})

test('owner-only reads are gated and validated, and approval invalidates pricing and catalog views', () => {
  const read = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminGoldMarket } = read('hooks/use-admin-endpoint.ts')
  assert.equal(useAdminGoldMarket(false, () => {}).key, null)
  const request = useAdminGoldMarket(true, () => {})
  assert.equal(request.key, '/api/admin/gold-market')
  assert.equal(request.options.shouldRetryOnError, false)
  assert.equal(request.options.schema.safeParse({ choices: [] }).success, false)
  const { pricingKey } = read('lib/catalog/cache.ts')
  for (const path of ['admin/gold-market', 'admin/gold-rates', 'admin/gold-rate-history', 'catalog/products/item/price']) {
    assert.equal(pricingKey('/api/' + path), true)
  }
  assert.equal(pricingKey('/api/admin/customers'), false)
})

test('editor previews one form selection without publishing or losing inputs', async () => {
  const requests = [], state = []
  const read = sourceLoader({
    react: { useState: (value) => [value, (next) => state.push(next)] },
    'react-hook-form': { useForm: () => ({ formState: {}, handleSubmit: (handler) => handler }) },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/sheet': {
      Sheet: 'Sheet', SheetContent: 'Content', SheetHeader: 'Header', SheetDescription: 'Description', SheetTitle: 'Title',
    },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'Confirm' },
    './market-confirmation': { MarketConfirmation: 'Confirmation' },
    './proposal-fields': { ProposalFields: 'Fields' },
    '@/stores/hooks/use-admin-gold-pricing': { useStoreGoldPricing: () => ({ reviewMarket: assert.fail }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: assert.fail }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      requests.push(args)
      return { data: { proposal: args[2], selling_rate: '138000', change: null, change_percent: null,
        gross_spread: '18000', warnings: [] } }
    } }) },
  })
  const { MarketEditor } = read('components/admin/gold-pricing/market/market-editor.tsx')
  function submit(blocked) {
    const tree = MarketEditor({ row, markup: '15', blocked, expired: blocked, saved: assert.fail })
    return findAll(tree, (node) => node.type === 'form')[0].props.onSubmit(values)
  }
  await submit(true)
  assert.equal(requests.length, 0)
  await submit(false)
  assert.deepEqual(requests, [['post', '/admin/gold-market/preview', proposalFor(row, values)]])
  assert.equal(state[0].selling_rate, '138000')
})
