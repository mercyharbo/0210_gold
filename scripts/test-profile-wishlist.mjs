import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const id = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const saved = {
  product_id: id, slug: 'saved-pendant', name: 'Saved pendant', available: true, listed: true,
  image_alt: null, image_url: null, created_at: '2026-12-30T12:00:00Z',
  availability_mode: 'supplier', starting_from: true, available_variants: 2,
  display_price: { amount: 135000, available: true, currency: 'NGN' },
}
const page = { items: [saved], page: 1, total: 1, page_size: 100 }

test('wishlist validation rejects malformed availability, money and pagination', () => {
  const { wishlistSchema } = sourceLoader()('lib/validations/account-wishlist.ts')
  assert.deepEqual(wishlistSchema.parse(page), page)
  for (const patch of [
    { available: 'yes' }, { product_id: 'invalid' }, { available_variants: -1 },
    { display_price: { ...saved.display_price, amount: 0.3 } },
    { display_price: { ...saved.display_price, currency: 'USD' } },
  ]) {
    assert.equal(wishlistSchema.safeParse({ ...page, items: [{ ...saved, ...patch }] }).success, false)
  }
  assert.equal(wishlistSchema.safeParse({ ...page, page: 0 }).success, false)
})

test('older saves use a shared visible-product key only when the first page is incomplete', () => {
  const reads = []
  let result = page
  const load = sourceLoader({
    './use-api-read': { useApiRead: (key, options) => {
      reads.push(key)
      assert.ok(options.schema)
      return { data: { data: key?.includes('product_id=') ? page : result } }
    } },
  })
  const { useAccountWishlist } = load('hooks/use-account-endpoint.ts')
  useAccountWishlist(1, false, [id])
  assert.deepEqual(reads.splice(0), [null, null])
  useAccountWishlist(1, true, [id])
  assert.deepEqual(reads.splice(0), ['/api/account/wishlist?page=1&page_size=100', null])
  result = { ...page, items: [{ ...saved, product_id: other }], total: 101 }
  const older = useAccountWishlist(1, true, [id, other])
  assert.equal(older.data.data.items[0].product_id, id)
  assert.equal(reads.at(-1), '/api/account/wishlist?page_size=100&product_id=' + id + '&product_id=' + other)
  useAccountWishlist(2)
  assert.deepEqual(reads.slice(-2), ['/api/account/wishlist?page=2&page_size=100', null])
})

test('unlisted saves can be removed without a broken link or a leaked price', () => {
  const load = sourceLoader({
    'next/image': { default: 'img' },
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/button': { Button: 'button' },
    '@/hooks/use-account-endpoint': { useAccountWishlist: (_, enabled) => {
      assert.equal(enabled, false)
      return {}
    } },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
    swr: { useSWRConfig: () => ({}) },
    '@/lib/analytics/events': { trackEcommerce: () => assert.fail('Private wishlist analytics') },
  })
  const { HomeProductCard } = load('components/home/product-card.tsx')
  const render = (product) => renderToStaticMarkup(createElement(HomeProductCard, { product }))
  const html = render({ ...saved, slug: '', listed: false, available: false,
    name: 'Unavailable product', display_price: { ...saved.display_price, amount: null, available: false } })
  assert.match(html, /Remove Unavailable product from wishlist/)
  assert.doesNotMatch(html, /href=|₦/)
  const active = render(saved)
  assert.match(active, /href="\/products\/saved-pendant"/)
  assert.match(active, /From ₦135,000/)
  assert.match(active, /2 variants available/)
})

test('profile separates empty, failed and paginated reads and refreshes the selected page', async () => {
  let current = 1
  let refreshes = 0
  const read = { data: { data: { ...page, total: 101 } }, mutate: async () => { refreshes++ } }
  const load = sourceLoader({
    react: { useState: () => [current, (value) => { current = value }] },
    '@/hooks/use-account-endpoint': { useAccountWishlist: (requested) => {
      assert.equal(requested, current)
      return read
    } },
    '@/components/home/product-card': { HomeProductCard: 'card' },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/api-feedback': { ApiFeedback: 'feedback' },
    '@/components/storefront/navigation-link': { default: 'a' },
    './profile-loading': { WishlistLoading: 'loading' },
  })
  const { ProfileWishlistTab } = load('components/profile/profile-wishlist-tab.tsx')
  const find = (node, label) => {
    if (!node || typeof node !== 'object') return
    if (node.props?.children === label) return node
    const children = Array.isArray(node) ? node : [node.props?.children]
    return children.map((child) => find(child, label)).find(Boolean)
  }
  find(ProfileWishlistTab(), 'Next').props.onClick()
  assert.equal(current, 2)
  await find(ProfileWishlistTab(), 'Refresh wishlist').props.onClick()
  assert.equal(refreshes, 1)
  read.error = { status: 401, message: 'Sign in again' }
  const failed = JSON.stringify(ProfileWishlistTab())
  assert.match(failed, /Sign in again/)
  assert.doesNotMatch(failed, /Saved pendant|wishlist is empty/)
  delete read.error
  read.data.data = { ...page, items: [], total: 0 }
  assert.match(JSON.stringify(ProfileWishlistTab()), /No saved pieces remain/)
  find(ProfileWishlistTab(), 'Previous').props.onClick()
  assert.match(JSON.stringify(ProfileWishlistTab()), /Your wishlist is empty/)
})
