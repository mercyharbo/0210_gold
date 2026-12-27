import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { historySchema } = load('lib/validations/pricing-history.ts')
const { dateRange, emptyFilters, changeLabel, actorLabel } = load('lib/pricing/history.ts')
const item = {
  id: '00000000-0000-4000-8000-000000000001',
  karat: '18k', basis: 'selling', action: 'set', method: 'supplier_markup',
  rate: '138000.00', previous_rate: '120000.00', change: '18000.00', change_percent: '15.00',
  source_label: 'Private quote', actor_name: 'Owner', actor_id: 'owner-1',
  market_reference: '112500.00', supplier_cost: '120000.00', gross_spread: '18000.00', markup_percent: '15',
  recorded_at: '2026-12-27T00:00:00Z', expires_at: '2026-12-29T00:00:00Z',
}

test('history validates snapshots and removed records without treating an absent price as zero', () => {
  const page = { total: 1, page: 1, page_size: 24, actors: [], items: [item],
    summary: { selling: 1, supplier: 0, approvals: 1 } }
  assert.equal(historySchema.safeParse(page).success, true)
  const removed = { ...item, action: 'removed', method: 'removed', rate: null, change: null, change_percent: null }
  assert.equal(historySchema.safeParse({ ...page, items: [removed] }).success, true)
  assert.equal(historySchema.safeParse({ ...page, items: [{ ...removed, rate: '1' }] }).success, false)
  assert.equal(changeLabel(removed), 'Removed')
  assert.equal(changeLabel(item), 'Up 15.00%')
  assert.equal(changeLabel({ ...item, change: null }), 'No comparison')
  assert.equal(actorLabel(null, null), 'Not recorded')
})

test('Lagos calendar presets include today and cross month and year boundaries', () => {
  const now = Date.parse('2026-12-31T23:00:00Z')
  assert.deepEqual(dateRange('Today', now), { date_from: '2027-01-01', date_to: '2027-01-01' })
  assert.deepEqual(dateRange('Yesterday', now), { date_from: '2026-12-31', date_to: '2026-12-31' })
  assert.equal(dateRange('Last 7 days', now).date_from, '2026-12-26')
  assert.equal(dateRange('Last 30 days', now).date_from, '2026-12-03')
  assert.equal(dateRange('This month', now).date_from, '2027-01-01')
})

test('read hook encodes filters, gates reads and uses server pagination', () => {
  const read = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  const { useAdminPricingHistory } = read('hooks/use-admin-endpoint.ts')
  assert.equal(useAdminPricingHistory(emptyFilters, 1, false).key, null)
  const response = useAdminPricingHistory({ ...emptyFilters, actor_id: 'abc&karat=1k', method: 'manual' }, 2, true)
  assert.equal(response.key, '/api/admin/gold-rate-history?page=2&page_size=24&method=manual&actor_id=abc%26karat%3D1k')
  assert.equal(response.options.schema.safeParse([]).success, false)
})

test('applying filters resets page, selection and open state, logout resets filters', () => {
  const { usePricingHistoryUi } = load('stores/pricing-history-ui.ts')
  const ui = usePricingHistoryUi.getState()
  ui.setPage(4)
  ui.select(item.id)
  ui.setFiltering(true)
  ui.apply({ ...emptyFilters, basis: 'selling' })
  const state = usePricingHistoryUi.getState()
  assert.equal(state.page, 1)
  assert.equal(state.selectedId, null)
  assert.equal(state.filtering, false)
  assert.equal(state.filters.basis, 'selling')
  state.reset()
  assert.deepEqual(usePricingHistoryUi.getState().filters, emptyFilters)
})

test('owner sees snapshot details and staff receive no private calculation panel or source', () => {
  const read = sourceLoader({
    '@/stores/hooks/use-pricing-history': { useStorePricingHistory: () => ({}) },
    '@/components/ui/sheet': { Sheet: 'Sheet', SheetContent: 'Content', SheetHeader: 'Header',
      SheetDescription: 'Description', SheetTitle: 'Title' },
  })
  const { HistoryDetails } = read('components/admin/gold-pricing/history/history-details.tsx')
  const sections = (owner) => findAll(HistoryDetails({ owner, item }), (node) => node.props?.rows)
  assert.equal(sections(true).length, 3)
  assert.equal(sections(false).length, 2)
  assert.doesNotMatch(JSON.stringify(sections(false)), /Private quote|Supplier cost|Gross spread/)
})

test('F09 hides supplier controls from staff who can edit selling rates', () => {
  const read = sourceLoader({
    '@/components/ui/button': { Button: 'Button' },
    '@/stores/hooks/use-admin-gold-pricing': { useStoreGoldPricing: () => ({ filter: 'All' }) },
  })
  const { RateList } = read('components/admin/gold-pricing/rate-list.tsx')
  const rows = [{ karat: '18k', enabled: true, status: 'Missing' }]
  const buttons = (owner) => findAll(RateList({ rows, owner, editable: true, now: 0 }), (node) => node.type === 'Button')
  assert.match(JSON.stringify(buttons(true)), /Add 18K supplier rate/)
  assert.doesNotMatch(JSON.stringify(buttons(false)), /supplier/i)
  assert.match(JSON.stringify(buttons(false)), /Add 18K selling rate/)
})
