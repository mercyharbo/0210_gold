import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

test('status badges share pill shape and semantic colors with explicit readable labels', () => {
  const { StatusBadge } = sourceLoader()('components/ui/status-badge.tsx')
  for (const [status, tone] of [['paid', 'success'], ['approved', 'success'], ['awaiting_payment', 'warning'],
    ['payment_review', 'warning'], ['expired', 'destructive'], ['cancelled', 'destructive']]) {
    const badge = StatusBadge({ status, label: 'Customer-readable status' })
    assert.match(badge.props.className, /rounded-full/)
    assert.ok(badge.props.className.includes(`text-${tone}`))
    assert.equal(badge.props.children, 'Customer-readable status')
  }
  assert.doesNotMatch(StatusBadge({ status: 'awaiting_payment' }).props.children, /_/)
})

test('overview sections stretch together and bottom panels have bounded, keyboard-accessible scrolling', () => {
  const source = fs.readFileSync('components/admin/overview/admin-overview.tsx', 'utf8')
  assert.match(source, /items-stretch/)
  assert.match(source, /size='md'/)
  assert.match(source, /h-10 rounded-md/)
  const layout = fs.readFileSync('app/(admin)/admin/layout.tsx', 'utf8')
  assert.ok(layout.includes('[&_h1]:font-sans') && layout.includes('[&_h2]:font-sans'))
  const load = sourceLoader({
    'next/link': { default: 'Link' },
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
    '@/components/ui/table': Object.fromEntries(['Table', 'TableBody', 'TableCell', 'TableHead', 'TableHeader', 'TableRow'].map((name) => [name, name])),
  })
  const { OverviewProducts } = load('components/admin/overview/overview-products.tsx')
  assert.match(OverviewProducts({ products: [] }).props.className, /h-full/)
  const { OverviewAttention } = load('components/admin/overview/overview-attention.tsx')
  const attention = OverviewAttention({ attention: { awaiting_preparation: 1, payment_reviews: 0, pending_decisions: 1, inspection_holds: 0, refund_follow_up: 0, ready_to_dispatch: 1 }, access: { role: 'staff', permissions: [] } })
  assert.match(attention.props.className, /h-112/)
  const { OverviewOrders } = load('components/admin/overview/overview-orders.tsx')
  const orders = OverviewOrders({ orders: [], canView: true })
  assert.match(orders.props.className, /h-112/)
  const region = findAll(orders, (node) => node.props?.role === 'region')[0]
  assert.equal(region.props.tabIndex, 0)
  assert.match(region.props.className, /scrollbar-hide/)
  assert.match(region.props.className, /overflow-y-auto/)
})

test('shared account identity uses real initials, fallback icons and wrapping without invented images', () => {
  const load = sourceLoader({ '@/components/ui/avatar': { Avatar: 'Avatar', AvatarFallback: 'AvatarFallback' } })
  const { AccountAvatar, AccountMenuIdentity } = load('components/auth/account-menu-identity.tsx')
  assert.equal(find(AccountAvatar({ name: 'Ada James' }), 'AvatarFallback').props.children, 'AJ')
  assert.equal(typeof find(AccountAvatar({ name: '' }), 'AvatarFallback').props.children, 'object')
  const tree = AccountMenuIdentity({ name: 'Ada James', email: 'fixture@example.test' })
  assert.equal(findAll(tree, (node) => node.type === AccountAvatar).length, 1)
  assert.match(JSON.stringify(tree), /wrap-anywhere/)
  assert.match(JSON.stringify(tree), /fixture@example.test/)
  assert.equal(findAll(tree, (node) => node.type === 'img').length, 0)
})

test('storefront keeps identity in dropdown only, with no navigation avatar or dividers', () => {
  const read = { data: { data: { first_name: 'Ada', last_name: 'James', name: 'Ada James', email: 'fixture@example.test' } } }
  const names = ['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem', 'DropdownMenuLabel', 'DropdownMenuSeparator', 'DropdownMenuTrigger']
  const load = sourceLoader({
    'next/navigation': { usePathname: () => '/' },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/hooks/use-account-endpoint': { useAccountProfile: () => read },
    '@/components/auth/neon/sign-out-button': { SignOutButton: 'SignOut' },
    '@/components/auth/account-menu-identity': { AccountAvatar: 'Avatar', AccountMenuIdentity: 'Identity' },
    '@/components/ui/dropdown-menu': Object.fromEntries(names.map((name) => [name, name])),
    './nav-label': { NavLabel: 'NavLabel' },
  })
  const { StorefrontAccountMenu } = load('components/storefront/account-menu.tsx')
  const tree = StorefrontAccountMenu()
  assert.equal(find(tree, 'Avatar'), undefined)
  assert.equal(find(tree, 'DropdownMenuSeparator'), undefined)
  assert.equal(findAll(find(tree, 'DropdownMenuTrigger'), (node) => node.type === 'Identity').length, 0)
  assert.equal(find(tree, 'Identity').props.email, 'fixture@example.test')
  assert.ok(find(tree, 'SignOut'))
  read.error = { status: 401 }
  assert.equal(StorefrontAccountMenu().props.href, '/login')
})
