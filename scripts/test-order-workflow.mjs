import assert from 'node:assert/strict'
import test from 'node:test'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { order, ordersUi } from './helpers/admin-orders-harness.mjs'

const states = {
  acceptance_status: ['pending', 'accepted', 'declined', 'not_required'],
  procurement_status: ['pending', 'ordered', 'supplier_paid', 'in_transit', 'received', 'on_hold', 'inspected', 'packaged'],
  refund_status: ['requested', 'submitting', 'processing', 'failed', 'confirmed', 'review', 'manual'],
}

test('every workflow option is available in the sheet, sent before paging and removable', () => {
  const h = ordersUi()
  const { OrdersFilters } = h.load('components/admin/orders/orders-filters.tsx')
  const { OrderFilterSelect } = h.load('components/admin/orders/order-filter-select.tsx')
  const controls = findAll(OrdersFilters(), node => node.type === 'FilterSelect')
  const { setPage } = h.store.getState()
  for (const [name, expected] of Object.entries(states)) {
    const control = controls.find(node => node.props.name === name)
    assert.deepEqual(control.props.options.map(item => item.value), ['', ...expected])
    for (const value of expected) {
      setPage(3)
      const select = findAll(OrderFilterSelect(control.props), node => node.type === 'Select')[0]
      select.props.onValueChange(value)
      h.render()
      const query = new URLSearchParams(h.reads.at(-1))
      assert.equal(query.get(name), value)
      assert.equal(query.get('page'), '1')
      select.props.onValueChange('__all__')
      h.render()
      assert.equal(new URLSearchParams(h.reads.at(-1)).has(name), false)
    }
  }
})

test('sheet resets criteria and sort while retaining search, logout clears everything', () => {
  const h = ordersUi()
  const { OrdersFilters } = h.load('components/admin/orders/orders-filters.tsx')
  h.store.setState({ search: 'Gold', status: 'paid', acceptance_status: 'accepted', procurement_status: 'inspected',
    fulfilment_status: 'processing', date_from: '2026-12-01', sort: 'oldest', page: 4 })
  h.render()
  const applied = new URLSearchParams(h.reads.at(-1))
  assert.equal(applied.get('acceptance_status'), 'accepted')
  assert.equal(applied.get('procurement_status'), 'inspected')
  assert.equal(applied.get('fulfilment_status'), 'processing')
  const sheet = OrdersFilters()
  const trigger = findAll(sheet, node => node.type === 'SheetTrigger')[0]
  assert.equal(trigger.props.children.props.children.at(-1), ' (6)')
  findAll(sheet, node => node.props?.children === 'Reset filters')[0].props.onClick()
  h.render()
  assert.equal(h.reads.at(-1), 'page=1&page_size=24&sort=newest&q=Gold')
  h.store.getState().reset()
  assert.equal(h.store.getState().search, '')
})

test('validated order rows retain supplier stages and distinguish collection from refund', () => {
  const h = ordersUi()
  const { adminOrderSchema } = h.load('lib/validations/admin-orders.ts')
  const { AdminOrdersTable } = h.load('components/admin/orders/admin-orders-table.tsx')
  const render = fields => JSON.stringify(AdminOrdersTable({ orders: [adminOrderSchema.parse({ ...order, ...fields })] }))
  for (const [name, values] of Object.entries(states)) {
    assert.equal(adminOrderSchema.safeParse({ ...order, [name]: 'unknown_status' }).success, false)
    for (const value of values) assert.equal(adminOrderSchema.parse({ ...order, [name]: value })[name], value)
  }
  assert.match(render({ acceptance_status: 'accepted', procurement_status: 'on_hold' }), /Inspection on hold/)
  const declined = render({ acceptance_status: 'declined', refund_status: 'manual', refund_required: true })
  assert.match(declined, /Manual follow-up/)
  assert.match(declined, /Payment confirmed/)
  assert.doesNotMatch(declined, /Awaiting preparation/)
  assert.doesNotMatch(render({ acceptance_status: 'pending' }), /Awaiting preparation/)
  assert.match(render({ acceptance_status: 'declined', refund_status: 'confirmed' }), /Confirmed/)
  assert.match(render({}), /Not required/)
})

test('invalid dates prevent cached rows from appearing and workflow-only matches have a filtered empty state', () => {
  const h = ordersUi()
  h.store.setState({ refund_status: 'review', date_from: '2026-12-10', date_to: '2026-12-09' })
  Object.assign(h.read, { isLoading: false, isValidating: false, data: { data: { items: [order], total: 1 } } })
  assert.equal(findAll(h.render(), node => node.type === 'OrdersTable').length, 0)
  assert.equal(h.reads.at(-1), null)
  h.store.setState({ date_from: '', date_to: '' })
  h.read.data.data = { items: [], total: 0, page: 1, page_size: 24 }
  assert.equal(findAll(h.render(), node => node.type === 'h2')[0].props.children, 'No matching orders.')
  assert.equal(h.load('lib/analytics/config.ts').analyticsPage('/admin/orders'), null)
})
