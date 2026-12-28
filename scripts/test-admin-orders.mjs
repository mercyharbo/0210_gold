import assert from 'node:assert/strict'
import test from 'node:test'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { order, ordersUi } from './helpers/admin-orders-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

test('order store holds UI state only, resets pagination and clears filters/pickers', () => {
  const h = ordersUi(), state = h.store.getState()
  state.setPage(3)
  state.setFilter('status', 'paid')
  assert.equal(h.store.getState().page, 1)
  state.setOpenDatePicker('date_from')
  state.reset()
  assert.equal(h.store.getState().status, '')
  assert.equal(h.store.getState().openDatePicker, null)
  assert.equal('data' in h.store.getState(), false)
  assert.equal('execute' in h.store.getState(), false)
})

test('server query encoding preserves all filters; invalid ranges disable reads', () => {
  const h = ordersUi()
  const { adminOrdersQuery } = h.load('lib/commerce/admin-order-query.ts')
  h.store.setState({ search: 'Ada+100%@example.test', status: 'paid', fulfilment_status: 'shipped',
    checkout_type: 'guest', date_from: '2026-12-01', date_to: '2026-12-04', sort: 'total_desc', page: 2 })
  const query = new URLSearchParams(adminOrdersQuery(h.store.getState()))
  assert.equal(query.get('q'), 'Ada+100%@example.test')
  for (const field of ['status', 'fulfilment_status', 'checkout_type', 'date_from', 'date_to', 'sort', 'page']) {
    assert.equal(query.get(field), String(h.store.getState()[field]))
  }
  h.store.setState({ date_to: '2026-11-01' })
  h.render()
  assert.equal(h.reads.at(-1), null)
})

test('orders have matched initial loading, populated/empty/error states and retained background records', async () => {
  const h = ordersUi()
  assert.equal(find(h.render(), 'OrdersLoading').props.rowsOnly, true)
  assert.ok(find(h.render(), 'OrdersFilters'))
  Object.assign(h.read, { isLoading: false, isValidating: false,
    data: { data: { items: [order], total: 25, page: 1, page_size: 24 } } })
  let tree = h.render()
  assert.equal(find(tree, 'OrdersTable').props.orders[0].total, '150.01')
  const next = findAll(tree, (node) => node.type === 'Button' && node.props.children === 'Next')[0]
  next.props.onClick()
  assert.equal(h.store.getState().page, 2)
  h.read.isValidating = true
  assert.ok(find(h.render(), 'OrdersTable'))
  h.read.isValidating = false
  h.read.error = { status: 503, message: 'Orders temporarily unavailable.' }
  tree = h.render()
  assert.ok(find(tree, 'OrdersTable'))
  assert.equal(find(tree, 'ApiFeedback').props.message, 'Orders temporarily unavailable.')
  await find(tree, 'ApiFeedback').props.onRetry()
  assert.equal(h.refreshes(), 1)
  h.read.error.status = 403
  assert.equal(find(h.render(), 'OrdersTable'), undefined)
  h.read.error = undefined
  h.read.data = { data: { items: [], total: 0, page: 1, page_size: 24 } }
  assert.equal(find(h.render(), 'OrdersTable'), undefined)
  assert.equal(find(h.render(), 'h2').props.children, 'No orders yet.')
})

test('filter sheet uses md selects and shadcn Calendar popovers with store-controlled open state', () => {
  const h = ordersUi()
  const { OrdersFilters } = h.load('components/admin/orders/orders-filters.tsx')
  const sheet = OrdersFilters()
  assert.ok(find(sheet, 'SheetTitle'))
  assert.equal(findAll(sheet, (node) => node.type === 'DateFilter').length, 2)
  assert.equal(findAll(sheet, (node) => node.type === 'Input' && node.props.type === 'date').length, 0)
  const { OrderFilterSelect } = h.load('components/admin/orders/order-filter-select.tsx')
  const select = OrderFilterSelect({ name: 'status', label: 'Payment status', options: [{ value: '', label: 'All' }, { value: 'paid', label: 'Paid' }] })
  assert.equal(find(select, 'SelectTrigger').props.size, 'md')
  find(select, 'Select').props.onValueChange('paid')
  assert.equal(h.store.getState().status, 'paid')
  const { OrderDateFilter } = h.load('components/admin/orders/order-date-filter.tsx')
  let picker = OrderDateFilter({ name: 'date_from', label: 'From date' })
  find(picker, 'DatePicker').props.onOpenChange(true)
  assert.equal(h.store.getState().openDatePicker, 'date_from')
  find(picker, 'DatePicker').props.onChange('2026-12-04')
  find(picker, 'DatePicker').props.onOpenChange(false)
  assert.equal(h.store.getState().date_from, '2026-12-04')
  assert.equal(h.store.getState().openDatePicker, null)
  picker = OrderDateFilter({ name: 'date_from', label: 'From date' })
  find(picker, 'DatePicker').props.onChange('')
  assert.equal(h.store.getState().date_from, '')
  h.store.getState().setOpenDatePicker('date_to')
  find(OrdersFilters(), 'Sheet').props.onOpenChange(false)
  assert.equal(h.store.getState().openDatePicker, null)
})

test('order table displays saved amounts, shows delivery only when paid and exposes copy-only dropdown', () => {
  const h = ordersUi()
  const { AdminOrdersTable } = h.load('components/admin/orders/admin-orders-table.tsx')
  for (const status of ['paid', 'awaiting_payment', 'cancelled', 'payment_review', 'expired']) {
    const tree = AdminOrdersTable({ orders: [{ ...order, status }] })
    assert.equal(findAll(tree, (node) => node.type === 'StatusBadge').length, status === 'paid' ? 2 : 1)
    assert.equal(find(tree, 'RowActions').props.reference, order.id)
    assert.equal(findAll(tree, (node) => node.type === 'a' || node.type === 'Link').length, 0)
    assert.match(JSON.stringify(tree), /₦150\.01/)
  }
})

test('copy action reports clipboard success and safely handles unavailable clipboard', async (t) => {
  const h = ordersUi()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  t.after(() => descriptor ? Object.defineProperty(globalThis, 'navigator', descriptor) : delete globalThis.navigator)
  const copied = []
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (value) => copied.push(value) } } })
  const { OrderRowActions } = h.load('components/admin/orders/order-row-actions.tsx')
  const tree = OrderRowActions({ reference: order.id })
  assert.equal(find(tree, 'Link').props.href, `/admin/orders/${order.id}`)
  findAll(tree, (node) => node.type === 'DropdownMenuItem' && node.props.onSelect)[0].props.onSelect()
  await new Promise(setImmediate)
  assert.deepEqual(copied, [order.id])
  assert.deepEqual(h.toasts.at(-1), ['Order reference copied.', 'success'])
  navigator.clipboard.writeText = async () => { throw new Error('Permission denied') }
  findAll(OrderRowActions({ reference: order.id }), (node) => node.type === 'DropdownMenuItem' && node.props.onSelect)[0].props.onSelect()
  await new Promise(setImmediate)
  assert.equal(h.toasts.at(-1)[1], 'failure')
})

test('read hook keeps transport separate from UI state and validates private response contracts', () => {
  const reads = []
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => reads.push({ key, options }) } })
  const { useAdminOrders: readOrders } = load('hooks/use-admin-endpoint.ts')
  readOrders(null)
  assert.equal(reads[0].key, null)
  readOrders('page=1&page_size=24')
  const latest = reads.at(-1)
  assert.equal(latest.key, '/api/admin/orders?page=1&page_size=24')
  assert.equal(latest.options.keepPreviousData, true)
  assert.equal(latest.options.schema.safeParse({ items: [order], total: 1, page: 1, page_size: 24 }).success, true)
  assert.equal(latest.options.schema.safeParse({ items: [{ ...order, total: 'invalid' }], total: 1, page: 1, page_size: 24 }).success, false)
})
