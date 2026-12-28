import assert from 'node:assert/strict'
import test from 'node:test'
import { adminUi, signOutUi, findAll } from './helpers/admin-ui-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

test('sidebar selects only the actual route family, preserving collapsed link names', () => {
  const h = adminUi()
  const { AdminSidebar } = h.load('components/admin/admin-sidebar.tsx')
  for (const [path, expected] of [['/admin', 'Dashboard'], ['/admin/products', 'Products'],
    ['/admin/inventory', 'Inventory'], ['/admin/inventory-other', undefined],
    ['/admin/inventory/record-sale', 'Record sale'],
    ['/admin/inventory/sales', 'External sales'],
    ['/admin/inventory/history', 'Inventory history'],
    ['/admin/gold-pricing', 'Gold pricing'],
    ['/admin/user-roles', 'User roles'], ['/admin/settings', 'Settings'],
    ['/admin/products/example/edit', 'Products'], ['/admin/products-other', undefined]]) {
    h.navigate(path)
    const tree = AdminSidebar()
    const selected = findAll(tree, (node) => node.type === 'SidebarMenuButton' && node.props.isActive)
    assert.equal(selected.length, expected ? 1 : 0)
    if (expected) {
      assert.equal(selected[0].props.tooltip, expected)
      assert.equal(selected[0].props.children.props['aria-label'], expected)
      assert.equal(selected[0].props.children.props['aria-current'], 'page')
    }
    assert.doesNotMatch(JSON.stringify(tree), /Gold Admin/)
    assert.match(JSON.stringify(tree), /0210 Gold/)
    assert.equal(findAll(tree, (node) => node.type === 'Link' && node.props['aria-label'] === 'Back to store').length, 1)
  }
})

test('avatar uses the authorized admin read, real initials and safe fallbacks with settings/logout', () => {
  const h = adminUi()
  const { AdminAccountMenu } = h.load('components/admin/admin-account-menu.tsx')
  const { AccountAvatar } = h.load('components/auth/account-menu-identity.tsx')
  let tree = AdminAccountMenu()
  assert.equal(find(tree, 'Button').props['aria-label'], 'Open account menu')
  assert.equal(typeof find(AccountAvatar(find(tree, 'AccountAvatar').props), 'AvatarFallback').props.children, 'object')
  h.read.data = { data: { first_name: 'Ada', last_name: 'James', name: 'Account name' } }
  tree = AdminAccountMenu()
  assert.equal(find(AccountAvatar(find(tree, 'AccountAvatar').props), 'AvatarFallback').props.children, 'AJ')
  assert.equal(find(tree, 'AccountMenuIdentity').props.name, 'Ada James')
  assert.equal(find(tree, 'Link').props.href, '/admin/settings')
  assert.equal(find(tree, 'SignOut').props.asMenuItem, true)
  h.read.error = { status: 403 }
  assert.equal(find(AdminAccountMenu(), 'AccountMenuIdentity').props.name, '')
  assert.ok(h.flags.every((enabled) => enabled === true))
})

test('header retains toggle, breadcrumbs and store link while using the avatar menu', () => {
  const h = adminUi()
  h.navigate('/admin/products')
  const { AdminHeader } = h.load('components/admin/admin-header.tsx')
  const tree = AdminHeader()
  assert.ok(find(tree, 'SidebarTrigger'))
  assert.ok(find(tree, 'AccountMenu'))
  assert.equal(find(tree, 'SignOut'), undefined)
  assert.equal(findAll(tree, (node) => node.type === 'Link' && node.props.href === '/')[0].props.target, '_blank')
})

test('menu logout keeps the menu open and disables repeated selection while pending', async () => {
  const h = signOutUi()
  let release
  h.request.execute = async (...args) => {
    h.calls.push(['request', ...args])
    await new Promise((resolve) => { release = resolve })
  }
  let prevented = 0
  find(h.render(), 'MenuItem').props.onSelect({ preventDefault: () => { prevented++ } })
  await Promise.resolve()
  const pending = find(h.render(), 'MenuItem')
  assert.equal(pending.props.disabled, true)
  assert.equal(pending.props['aria-busy'], true)
  pending.props.onSelect({ preventDefault: () => { prevented++ } })
  assert.equal(h.calls.length, 1)
  release()
  await Promise.all(h.tasks)
  assert.deepEqual(h.calls, [
    ['request', 'post', '/auth/logout'], ['reset'], ['cache', true, undefined, { revalidate: false }],
    ['replace', '/login'], ['router-refresh'],
  ])
  assert.equal(prevented, 2)
})

test('logout errors preserve the session and expose the original safe error in the open menu', async () => {
  const h = signOutUi()
  h.request.execute = async () => { throw new Error('Sign out is temporarily unavailable.') }
  find(h.render(), 'MenuItem').props.onSelect({ preventDefault: () => {} })
  await Promise.all(h.tasks)
  assert.equal(h.calls.length, 0)
  assert.equal(find(h.render(), 'FieldError').props.errors[0].message, 'Sign out is temporarily unavailable.')
  assert.equal(find(h.render(), 'MenuItem').props.disabled, false)
})

test('existing button logout still works and cache refresh failure does not undo a successful logout', async () => {
  const h = signOutUi()
  h.failRefresh()
  const tree = h.render(false)
  assert.equal(tree.type, 'form')
  assert.ok(find(tree, 'Button'))
  await tree.props.onSubmit()
  assert.deepEqual(h.calls.at(-2), ['replace', '/login'])
  assert.deepEqual(h.calls.at(-1), ['router-refresh'])
})

test('inventory access is independent of product, adjustment, sales and reporting grants', () => {
  const h = adminUi()
  const { canOpenAdminPage } = h.load('lib/admin/page-access.ts')
  const { AdminSidebar } = h.load('components/admin/admin-sidebar.tsx')
  const path = '/admin/inventory'
  const viewer = { role: 'admin', permissions: ['inventory.view'] }
  const otherGrants = ['products.view', 'inventory.adjust', 'inventory.record_sales', 'inventory.reports']

  for (const [access, allowed] of [
    [viewer, true],
    [{ role: 'super_admin', permissions: [] }, true],
    [{ role: 'admin', permissions: otherGrants }, false],
    [{ ...viewer, role: 'customer' }, false],
    [undefined, false],
  ]) {
    h.access.data.data = access
    const links = findAll(AdminSidebar(), (node) => node.type === 'Link' && node.props.href === path)
    assert.equal(links.length, allowed ? 1 : 0)
    assert.equal(canOpenAdminPage(access, path), allowed)
  }

  assert.equal(canOpenAdminPage(viewer, '/admin/products'), false)
  assert.equal(canOpenAdminPage(viewer, '/admin/inventory/sales'), true)
  assert.equal(canOpenAdminPage(viewer, '/admin/inventory/sales/unknown'), false)
})

test('navigation and direct routes follow the current grants across account changes', () => {
  const h = adminUi()
  const { canOpenAdminPage } = h.load('lib/admin/page-access.ts')
  const { AdminSidebar } = h.load('components/admin/admin-sidebar.tsx')
  const admin = { role: 'admin', permissions: ['products.view', 'gold_rates.view'] }
  h.access.data.data = admin
  const items = () => findAll(AdminSidebar(), (node) => node.type === 'SidebarMenuButton' && node.props.tooltip)
    .map((node) => node.props.tooltip)
  assert.deepEqual(items(), ['Products', 'Product guides', 'Gold pricing', 'Settings', 'View Store'])
  assert.equal(canOpenAdminPage(admin, '/admin/products/example/edit'), false)
  assert.equal(canOpenAdminPage(admin, '/admin/products/new'), false)
  assert.equal(canOpenAdminPage(admin, '/admin/user-roles'), false)
  assert.equal(canOpenAdminPage(admin, '/admin/products/example'), true)
  assert.equal(canOpenAdminPage(admin, '/admin/product-guides'), true)
  assert.equal(canOpenAdminPage(admin, '/admin/gold-pricing'), true)
  const historyPath = '/admin/gold-pricing/history'
  assert.equal(canOpenAdminPage(admin, historyPath), true)
  assert.equal(canOpenAdminPage({ ...admin, permissions: ['settings.view'] }, historyPath), false)
  const calculator = '/admin/gold-pricing/calculator'
  assert.equal(canOpenAdminPage({ ...admin, permissions: ['gold_rates.view', 'gold_rates.update'] }, calculator), false)
  assert.equal(canOpenAdminPage({ ...admin, role: 'super_admin' }, calculator), true)
  const marketPath = '/admin/gold-pricing/market-rates'
  assert.equal(canOpenAdminPage({ ...admin, permissions: ['gold_rates.view', 'gold_rates.update'] }, marketPath), false)
  assert.equal(canOpenAdminPage({ ...admin, role: 'super_admin' }, marketPath), true)
  assert.equal(canOpenAdminPage({ ...admin, permissions: ['settings.view'] }, '/admin/gold-pricing'), false)
  h.access.error = { status: 403 }
  assert.equal(items().includes('Products'), false)
  assert.equal(canOpenAdminPage({ ...admin, role: 'customer' }, '/admin/products'), false)
})

test('record sale grants access to the form only, independently of the inventory page', () => {
  const h = adminUi()
  const { canOpenAdminPage } = h.load('lib/admin/page-access.ts')
  const { AdminSidebar } = h.load('components/admin/admin-sidebar.tsx')
  const path = '/admin/inventory/record-sale'
  const seller = { role: 'admin', permissions: ['inventory.record_sales'] }
  const viewer = { role: 'admin', permissions: ['inventory.view', 'inventory.adjust', 'products.view'] }

  for (const [access, allowed] of [
    [seller, true],
    [viewer, false],
    [{ role: 'super_admin', permissions: [] }, true],
    [{ ...seller, role: 'customer' }, false],
    [undefined, false],
  ]) {
    h.access.data.data = access
    const links = findAll(AdminSidebar(), (node) => node.type === 'Link' && node.props.href === path)
    assert.equal(links.length, allowed ? 1 : 0)
    assert.equal(canOpenAdminPage(access, path), allowed)
  }

  assert.equal(canOpenAdminPage(seller, '/admin/inventory'), false)
  assert.equal(canOpenAdminPage(seller, path + '/other'), false)
  assert.equal(canOpenAdminPage(seller, '/admin/inventory/sales'), false)

  const { AdminHeader } = h.load('components/admin/admin-header.tsx')
  h.navigate(path)
  h.access.data.data = seller
  const inventoryLinks = () => findAll(AdminHeader(), (node) => node.type === 'Link' && node.props.href === '/admin/inventory')
  assert.equal(inventoryLinks().length, 0)
  assert.equal(findAll(AdminHeader(), (node) => node.props?.['aria-current'] === 'page').length, 1)
  h.access.data.data = { ...seller, permissions: [...seller.permissions, 'inventory.view'] }
  assert.equal(inventoryLinks().length, 1)
})
