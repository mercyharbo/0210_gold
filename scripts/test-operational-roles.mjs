import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { changePermission } = load('lib/admin/permissions.ts')
const { accessFormSchema } = load('lib/validations/admin-user-roles.ts')
const { canOpenAdminPage } = load('lib/admin/page-access.ts')
const id = '00000000-0000-4000-8000-000000000001'
const admin = permissions => ({ role: 'admin', permissions })

test('operational permissions add only their own view and preserve unrelated grants', () => {
  for (const key of ['inventory.record_sales', 'inventory.adjust', 'inventory.reports',
    'gold_rates.update', 'orders.manage_procurement', 'orders.manage_refunds']) {
    const view = key.split('.')[0] + '.view'
    const granted = changePermission(['dashboard.view'], key, true)
    assert.deepEqual(granted, ['dashboard.view', view, key])
    assert.ok(accessFormSchema.safeParse(admin(granted)).success)
    assert.deepEqual(changePermission(granted, view, false), granted)
    assert.deepEqual(changePermission(granted, key, true), granted)
    assert.deepEqual(changePermission(changePermission(granted, key, false), view, false), ['dashboard.view'])
    assert.equal(accessFormSchema.safeParse(admin([view, key, key])).success, false)
  }
})

test('permission editor locks View while any dependent action remains selected', () => {
  const field = { value: [], onChange(value) { field.value = value } }
  const ui = sourceLoader({ 'react-hook-form': { useController: () => ({ field }) } })
  const { PermissionFields } = ui('components/admin/user-roles/permission-fields.tsx')
  const input = key => findAll(PermissionFields({ role: 'admin' }),
    node => node.type === 'input' && node.props.value === key)[0].props
  const toggle = (key, checked) => input(key).onChange({ target: { checked } })
  toggle('orders.manage_procurement', true)
  assert.equal(input('orders.view').checked, true)
  assert.equal(input('orders.manage_refunds').checked, false)
  toggle('orders.manage_refunds', true)
  toggle('orders.manage_procurement', false)
  assert.equal(input('orders.view').disabled, true)
  toggle('orders.manage_refunds', false)
  assert.equal(input('orders.view').disabled, false)
})

test('refund, procurement and owner pricing screens have separate access boundaries', () => {
  const procurement = admin(['orders.view', 'orders.manage_procurement'])
  const refunds = admin(['orders.view', 'orders.manage_refunds'])
  const path = '/admin/orders/' + id
  for (const route of ['/admin/refunds', path + '/refund']) {
    assert.equal(canOpenAdminPage(procurement, route), false)
    assert.equal(canOpenAdminPage(refunds, route), true)
  }
  assert.equal(canOpenAdminPage(refunds, path + '/procurement'), false)
  assert.equal(canOpenAdminPage(procurement, path + '/procurement'), true)
  const pricing = admin(['gold_rates.view', 'gold_rates.update'])
  assert.ok(canOpenAdminPage(pricing, '/admin/gold-pricing/history'))
  for (const route of ['/admin/gold-pricing/market-rates', '/admin/gold-pricing/calculator', '/admin/user-roles']) {
    assert.equal(canOpenAdminPage(pricing, route), false)
    assert.ok(canOpenAdminPage({ role: 'super_admin', permissions: [] }, route))
  }
})

test('resetting the role sheet preserves search and returns to page one', () => {
  const store = load('stores/admin-user-roles-ui.ts').useAdminUserRolesUi
  store.getState().setSearch('Ada')
  store.getState().setRole('admin')
  store.getState().setPage(2)
  const ui = sourceLoader({
    '@/hooks/use-debounced-value': { useDebouncedValue: value => value },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => ({ data: { data: { id: 'owner', role: 'super_admin' } } }),
      useAdminUsers: () => ({ isLoading: true }),
    },
    '@/stores/hooks/use-admin-user-roles': { useStoreAdminUserRoles: store.getState },
    '@/components/admin/admin-filter-sheet': { AdminFilterSheet: 'Filters' },
    '@/components/ui/select': {},
    '@/components/ui/label': {},
    '@/components/ui/button': {},
    '@/components/ui/api-feedback': {},
    '../admin-page-header': {},
    './role-editor': {},
    './user-roles-table': {},
    './user-roles-loading': {},
  })
  const { UserRoles } = ui('components/admin/user-roles/user-roles.tsx')
  const sheet = findAll(UserRoles(), node => node.type === 'Filters')[0]
  assert.equal(sheet.props.activeCount, 1)
  sheet.props.onReset()
  assert.equal(store.getState().search, 'Ada')
  assert.equal(store.getState().role, 'all')
  assert.equal(store.getState().page, 1)
})

test('limited staff land on the first permitted page and direct restricted URLs stay denied', () => {
  let path = '/admin'
  const access = admin(['inventory.view'])
  const ui = sourceLoader({
    'next/navigation': { usePathname: () => path, redirect: url => { throw Error(url) } },
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => ({ data: { data: access } }) },
    '@/components/ui/api-feedback': { ApiFeedback: 'Denied' },
  })
  const { AdminPageAccess } = ui('components/admin/admin-page-access.tsx')
  const render = () => AdminPageAccess({ children: 'Private' })
  assert.throws(render, { message: '/admin/inventory' })
  access.permissions = ['gold_rates.view']
  assert.throws(render, { message: '/admin/gold-pricing' })
  path = '/admin/refunds'
  assert.equal(render().type, 'Denied')
  path = '/admin'
  access.permissions = []
  assert.equal(render().type, 'Denied')
})
