import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { member, pageUi, rolesUi, settings, settingsUi } from './helpers/admin-settings-roles-harness.mjs'

const load = sourceLoader()
const settingsSchemas = load('lib/validations/admin-settings.ts')
const roleSchemas = load('lib/validations/admin-user-roles.ts')
const query = load('lib/admin/user-roles-query.ts')
const { permissionKeys } = load('lib/admin/permissions.ts')

test('settings validation mirrors the backend limits', () => {
  const general = settingsSchemas.generalSettingsSchema
  assert.ok(general.safeParse({ ...settings, support_email: '' }).success)
  assert.equal(general.safeParse({ ...settings, store_name: '   ' }).success, false)
  assert.equal(general.safeParse({ ...settings, support_email: 'not-an-email' }).success, false)
  assert.equal(general.safeParse({ ...settings, business_hours: 'a'.repeat(301) }).success, false)
  const delivery = settingsSchemas.deliverySettingsSchema
  assert.ok(delivery.safeParse({ local_shipping_fee: '0', free_shipping_threshold: '100000.50' }).success)
  for (const value of ['-1', '1.234', 'abc', '']) {
    assert.equal(delivery.safeParse({ local_shipping_fee: value, free_shipping_threshold: '0' }).success, false, value)
  }
  assert.deepEqual(settingsSchemas.pickStoreSettings({ ...settings, id: 1, success: true }), settings)
})

test('saving one tab sends all 11 fields, keeps the latest values of every other field and refreshes settings', async () => {
  const latest = { ...settings, store_name: 'Renamed elsewhere', gbp_rate: '2200.00' }
  const ui = settingsUi({ latest })
  await ui.submit('delivery', { local_shipping_fee: '6000', free_shipping_threshold: '0' })

  const [[method, endpoint, payload]] = ui.state.calls
  assert.equal(method, 'put')
  assert.equal(endpoint, '/admin/settings')
  assert.deepEqual(Object.keys(payload).sort(), Object.keys(settings).sort())
  assert.equal(payload.store_name, 'Renamed elsewhere')
  assert.equal(payload.gbp_rate, '2200.00')
  assert.equal(payload.local_shipping_fee, '6000')
  assert.deepEqual(ui.state.resets.at(-1), { local_shipping_fee: '6000', free_shipping_threshold: '0' })
  assert.deepEqual(ui.state.toasts.at(-1), ['Settings saved.', 'success'])
  assert.deepEqual(ui.state.refreshes.map(({ matcher, options }) => [matcher, options]),
    [['/api/catalog/settings', { revalidate: false }], ['/api/catalog/settings', undefined]])
})

test('a failed settings save maps field errors with focus, keeps the draft and shows the server message', async () => {
  const ui = settingsUi()
  ui.state.failure = { message: 'The request contains invalid fields.', fieldErrors: { support_email: ['Invalid email.'] } }
  await ui.submit('general', { ...settings })
  assert.deepEqual(ui.state.errors[0], ['support_email', { message: 'Invalid email.' }, { shouldFocus: true }])
  assert.deepEqual(ui.state.toasts, [['The request contains invalid fields.', 'failure']])
  assert.equal(ui.state.resets.length, 0)

  const refresh = settingsUi()
  refresh.state.refreshFails = true
  await refresh.submit('general', { ...settings })
  assert.equal(refresh.state.toasts.at(-1)[1], 'warning')
})

test('settings form starts from the API values and disables saving while a request runs', () => {
  const ui = settingsUi({ loading: true })
  const tree = ui.render('general')
  assert.equal(ui.state.options.values.store_name, '0210 Gold')
  assert.equal(ui.state.options.values.local_shipping_fee, undefined)
  const buttons = findAll(tree, (node) => node.type === 'Button')
  assert.ok(buttons.every((button) => button.props.disabled))
  assert.ok(findAll(tree, (node) => node.type === 'fieldset')[0].props.disabled)
})

test('frontend permission keys match the FastAPI catalogue exactly', () => {
  const source = fs.readFileSync('backend/app/core/permissions.py', 'utf8')
  const modules = [...source.matchAll(/"(\w+)": (\([^)]*\)|CATALOG_ACTIONS)/g)].flatMap(([, module, actions]) =>
    (actions === 'CATALOG_ACTIONS' ? '"view","create","edit","delete"' : actions)
      .match(/"(\w+)"/g).map((action) => `${module}.${action.replaceAll('"', '')}`))
  assert.deepEqual(permissionKeys, modules)
})

test('access form rules match the backend', () => {
  const parse = (body) => roleSchemas.accessFormSchema.safeParse(body).success
  assert.ok(parse({ role: 'admin', permissions: ['orders.view', 'orders.manage_delivery'] }))
  assert.ok(parse({ role: 'customer', permissions: ['orders.view'] })) // Ignored on submit, never sent.
  assert.equal(parse({ role: 'admin', permissions: [] }), false)
  assert.equal(parse({ role: 'admin', permissions: ['orders.manage_delivery'] }), false)
  assert.equal(parse({ role: 'admin', permissions: ['orders.delete'] }), false)
  assert.equal(parse({ role: 'super_admin', permissions: [] }), false)
  const read = roleSchemas.adminUserPageSchema.parse({ items: [{ ...member, permissions: ['orders.view', 'future.key'] }], total: 1, page: 1, page_size: 24 })
  assert.deepEqual(read.items[0].permissions, ['orders.view'])
})

test('user queries omit "all", trim search and encode opaque IDs', () => {
  assert.equal(query.adminUsersQuery({ search: '  ', role: 'all', page: 1 }), 'page=1&page_size=24')
  assert.equal(query.adminUsersQuery({ search: ' Ada ', role: 'admin', page: 2 }), 'page=2&page_size=24&q=Ada&role=admin')
  assert.equal(query.userAccessPath('identity/ada 1'), '/admin/users/identity%2Fada%201/access')
  assert.ok(query.isAdminUsersKey('/api/admin/users?page=1'))
  assert.equal(query.isAdminUsersKey('/api/admin/users/x/access'), false)
  const store = load('stores/admin-user-roles-ui.ts').useAdminUserRolesUi
  store.getState().setPage(3)
  store.getState().setRole('admin')
  assert.equal(store.getState().page, 1)
  store.getState().reset()
  assert.equal(store.getState().role, 'all')
})

test('saving access sends the role and permissions to the encoded user path and refreshes user lists', async () => {
  const ui = rolesUi()
  assert.deepEqual(ui.state.options.values, { role: 'admin', permissions: member.permissions })
  await ui.submit({ role: 'admin', permissions: ['orders.view'] })
  assert.deepEqual(ui.state.calls[0], ['put', '/admin/users/identity%2Fada%201/access', { role: 'admin', permissions: ['orders.view'] }])
  assert.deepEqual(ui.state.toasts.at(-1), ['Access updated.', 'success'])
  assert.ok(ui.state.refreshes[0].matcher('/api/admin/users?page=1&page_size=24'))

  const revoke = rolesUi()
  await revoke.submit({ role: 'customer', permissions: ['orders.view'] })
  assert.deepEqual(revoke.state.calls[0][2], { role: 'customer', permissions: [] })
})

test('failed access saves keep the sheet open and show the permission error; protected users cannot be saved', async () => {
  const ui = rolesUi()
  ui.state.failure = { message: 'The request contains invalid fields.', fieldErrors: { 'permissions.0': ['Input should be a known permission'] } }
  await ui.submit({ role: 'admin', permissions: ['orders.view'] })
  assert.equal(ui.state.errors[0][0], 'permissions')
  assert.deepEqual(ui.state.toasts, [['The request contains invalid fields.', 'failure']])
  assert.equal(ui.state.refreshes.length, 0)

  for (const options of [{ currentId: member.id }, { user: { ...member, role: 'super_admin' } }]) {
    const locked = rolesUi(options)
    await locked.submit({ role: 'customer', permissions: [] })
    assert.equal(locked.state.calls.length, 0)
    const save = findAll(locked.render(), (node) => node.type === 'Button' && node.props.type === 'submit')[0]
    assert.ok(save.props.disabled)
  }
})

test('only a super admin requests the user list', () => {
  assert.deepEqual(pageUi({ data: { data: { id: 'a', role: 'admin', permissions: [] } } }).keys, [null])
  assert.deepEqual(pageUi({ data: { data: { id: 'b', role: 'super_admin', permissions: [] } } }).keys, ['page=1&page_size=24'])
  const denied = pageUi({ error: { status: 403, message: 'Administrator access is required.' } })
  assert.equal(findAll(denied.tree, (node) => node.type === 'ApiFeedback')[0].props.message, 'Administrator access is required.')
})
