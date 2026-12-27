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

const { sectionValues, settingsPatch } = load('lib/admin/settings.ts')
const general = sectionValues('general', settings)
const delivery = sectionValues('delivery', settings)

test('validate phone, public contacts and delivery bounds without assuming a schedule', () => {
  const valid = (values) => settingsSchemas.settingsSchema.safeParse(values).success
  assert.ok(valid(general) && valid(delivery))
  for (const change of [
    { store_name: '  ' }, { support_email: 'invalid' }, { support_phone: '+1' },
    { whatsapp_number: 'abc' }, { business_hours: 'a'.repeat(301) },
  ]) assert.equal(valid({ ...general, ...change }), false)
  for (const value of ['0', '-1', '1.234', 'abc', '']) {
    assert.equal(valid({ ...delivery, local_shipping_fee: value }), false)
  }
  const timed = { ...delivery, delivery_min_days: '3', delivery_max_days: '7', delivery_day_type: 'calendar' }
  assert.ok(valid(timed))
  assert.equal(settingsPatch(timed).delivery_max_days, 7)
  assert.equal(valid({ ...timed, delivery_max_days: '2' }), false)
  assert.equal(valid({ ...timed, delivery_day_type: '' }), false)
})

test('patch only one reviewed section and keep private edit stamps out of the public cache', async () => {
  const ui = settingsUi({ latest: { ...settings, store_name: 'Renamed elsewhere' } })
  await ui.submit('delivery', { ...delivery, local_shipping_fee: '6000', delivery_mode: 'flat' })
  const [[method, endpoint, payload]] = ui.state.calls
  assert.equal(method, 'patch')
  assert.equal(endpoint, '/admin/settings')
  assert.equal(payload.expected_revision, null)
  assert.equal(payload.local_shipping_fee, '6000')
  assert.equal(payload.free_shipping_threshold, '0')
  assert.equal(payload.delivery_day_type, null)
  assert.equal(payload.store_name, undefined)
  assert.equal(payload.gbp_rate, undefined)
  assert.ok(ui.state.resets.at(-1).expected_revision)
  assert.deepEqual(ui.state.toasts.at(-1), ['Settings saved.', 'success'])
  const [admin, storefront] = ui.state.refreshes
  assert.equal(admin.matcher, '/api/admin/settings')
  assert.equal(storefront.matcher, '/api/catalog/settings')
  assert.equal(admin.data.data.delivery_edit.actor_id, 'private')
  assert.equal(storefront.data.data.store_name, 'Renamed elsewhere')
  assert.equal(storefront.data.data.delivery_edit, undefined)
  assert.equal(storefront.data.data.general_edit, undefined)
  const included = settingsPatch({ ...delivery, delivery_mode: 'included' })
  assert.equal(included.local_shipping_fee, '0')
  assert.equal(included.free_shipping_threshold, '0')
})

test('failed saves focus the first invalid field, keep edits and distinguish refresh failures', async (t) => {
  t.after(() => { delete globalThis.requestAnimationFrame })
  globalThis.requestAnimationFrame = (callback) => callback()
  const ui = settingsUi()
  ui.state.failure = { message: 'Invalid fields.', fieldErrors: { 'general.support_email': ['Invalid email.'] } }
  await ui.submit('general', general)
  assert.equal(ui.state.focused, 'support_email')
  assert.deepEqual(ui.state.toasts, [['Invalid fields.', 'failure']])
  assert.equal(ui.state.resets.length, 0)
  const refresh = settingsUi()
  refresh.state.refreshFails = true
  await refresh.submit('general', general)
  assert.equal(refresh.state.toasts.at(-1)[1], 'warning')
})

test('prevent stale, pending and read-only submissions and refresh a conflict without discarding input', async () => {
  for (const options of [{ loading: true }, { editable: false }]) {
    const ui = settingsUi(options)
    const tree = ui.render('general')
    assert.ok(findAll(tree, (node) => node.type === 'fieldset')[0].props.disabled)
    await ui.submit('general', general)
    assert.equal(ui.state.calls.length, 0)
  }
  const ui = settingsUi()
  ui.state.failure = { status: 409, message: 'Settings changed.' }
  await ui.submit('general', general)
  assert.equal(ui.state.refreshes[0].matcher, '/api/admin/settings')
  assert.equal(ui.state.resets.length, 0)
  ui.state.original = general
  await ui.submit('general', general, { ...settings, general_edit: { revision: 'newer' } })
  assert.equal(ui.state.calls.length, 1)
})

test('pricing links respect supplier privacy', () => {
  const { PricingTools } = sourceLoader({ 'next/link': { default: 'Link' } })('components/admin/settings/pricing-tools.tsx')
  const links = (owner) => findAll(PricingTools({ owner }), (node) => node.type === 'Link').map((node) => node.props.href)
  assert.deepEqual(links(false), ['/admin/gold-pricing', '/admin/gold-pricing/history'])
  assert.deepEqual(links(true), [...links(false), '/admin/gold-pricing/market-rates', '/admin/gold-pricing/calculator'])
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
