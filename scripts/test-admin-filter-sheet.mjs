import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

function toolbar(sales) {
  let draft = null
  const sheet = ['Sheet', 'SheetTrigger', 'SheetContent', 'SheetHeader', 'SheetTitle', 'SheetDescription', 'SheetFooter', 'SheetClose']
  const load = sourceLoader({
    react: { useState: () => [draft, value => { draft = value }] },
    '@/components/ui/sheet': Object.fromEntries(sheet.map(name => [name, name])),
    '@/components/ui/input': { Input: 'Input' },
    '@/components/admin/date-range-fields': { DateRangeFields: 'DateRangeFields' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/checkbox': { Checkbox: 'Checkbox' },
    '@/components/admin/inventory-filter': { Filter: 'Filter' },
    '@/stores/hooks/use-sale-history': { useSaleFilters: () => store.getState() },
    '@/stores/hooks/use-admin-inventory': { useStoreAdminInventory: () => store.getState() },
    'lucide-react': { Search: 'Search', SlidersHorizontal: 'SlidersHorizontal' },
  })
  const store = sales ? load('stores/sale-history-ui.ts').useSaleHistoryUi : load('stores/admin-inventory-ui.ts').useAdminInventoryUi
  const component = sales
    ? load('components/admin/external-sales/sales-toolbar.tsx').SalesToolbar
    : load('components/admin/inventory/inventory-toolbar.tsx').InventoryToolbar

  function render() {
    const node = component({ categories: [{ slug: 'rings', name: 'Rings' }] })
    return node.type(node.props)
  }

  function controls(type) {
    const [content] = findAll(render(), child => child.type === 'SheetContent')
    return findAll(content, child => child.type === type).map(child => child.props)
  }

  const search = findAll(render(), child => child.props?.type === 'search')
  assert.equal(search.length, 1)
  search[0].props.onChange({ target: { value: 'Gold' } })
  assert.ok(controls('Input').every(input => input.type !== 'search'))
  assert.equal(controls('SheetClose').length, 1)
  const reset = () => controls('Button').find(button => button.children === 'Reset filters').onClick()
  return { controls, render, store, reset }
}

test('inventory sheet applies category, source and availability and resets without clearing search', () => {
  const { controls, store, reset } = toolbar(false)
  assert.deepEqual(controls('Filter').map(field => field.label), ['Category', 'Source', 'Availability'])
  store.getState().setPage(3)
  controls('Filter')[0].onChange('rings')
  controls('Filter')[1].onChange('owned_stock')
  controls('Filter')[2].onChange('low_stock')
  assert.equal(store.getState().page, 1)
  assert.equal(store.getState().filters.category, 'rings')
  controls('Filter')[1].onChange('supplier')
  assert.equal(store.getState().filters.availability, '')
  reset()
  assert.deepEqual(store.getState().filters, { q: 'Gold', category: '', availability: '', availability_mode: '' })
})

test('sales sheet applies valid controls live and discards invalid dates when dismissed', () => {
  const { controls, store, render, reset } = toolbar(true)
  assert.deepEqual(controls('Filter').map(field => field.label), ['Sales channel', 'Payment status'])
  controls('Filter')[0].onChange('instagram')
  controls('Filter')[1].onChange('deposit')
  controls('Checkbox')[0].onCheckedChange(true)
  function date(index, value) {
    const [range] = controls('DateRangeFields')
    range.onChange({ ...range.dates, [index ? 'date_to' : 'date_from']: value })
  }
  date(0, '2026-12-21')
  date(1, '2026-12-25')
  assert.deepEqual(store.getState().filters, {
    channel: 'instagram', status: 'deposit', outstanding_only: true,
    date_from: '2026-12-21', date_to: '2026-12-25', q: 'Gold',
  })
  const [trigger] = findAll(render(), node => node.type === 'SheetTrigger')
  assert.equal(trigger.props.children.props.children.at(-1), ' (5)')
  date(1, '2026-12-18')
  assert.match(controls('DateRangeFields')[0].error, /end date/)
  assert.equal(controls('Button').find(button => button.children === 'Done').disabled, true)
  assert.equal(store.getState().filters.date_to, '2026-12-25')
  findAll(render(), node => node.type === 'Sheet')[0].props.onOpenChange(false)
  assert.equal(controls('DateRangeFields')[0].dates.date_to, '2026-12-25')
  reset()
  assert.deepEqual(Object.values(store.getState().filters).filter(Boolean), ['Gold'])
})
