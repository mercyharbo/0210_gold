import assert from 'node:assert/strict'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

let profileRead, wishlistRead, execute, refresh, loading
let requests, notices, refreshedKeys, readArguments
const submitting = { current: false }
const keys = ['/api/account/wishlist?page=1&page_size=100', '/api/account/wishlist?page=2&page_size=100', '/api/account/profile', '/api/catalog/products']
const product = { id: 'backend-product-id', name: 'Gold ring' }
const load = sourceLoader({
  react: { useRef: () => submitting },
  '@/components/storefront/navigation-link': { default: 'a' },
  'lucide-react': { Heart: 'heart' },
  swr: { useSWRConfig: () => ({ mutate: async (matches) => {
    refreshedKeys.push(...keys.filter(matches))
    return refresh()
  } }) },
  '@/components/ui/button': { Button: 'button' },
  '@/components/ui/api-feedback': { ApiFeedback: 'feedback' },
  '@/hooks/use-account-endpoint': {
    accountWishlistKey: '/api/account/wishlist',
    useAccountProfile: () => profileRead,
    useAccountWishlist: (...args) => { readArguments.push(args); return wishlistRead },
  },
  '@/hooks/use-api-request': { useApiRequest: () => ({ loading, execute: async (...args) => {
    requests.push(args)
    return execute(...args)
  } }) },
  '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => notices.push(args) }) },
})
const { WishlistButton } = load('components/catalog/wishlist-button.tsx')
const { ApiError } = load('lib/api/client.ts')

function find(element, type) {
  if (!element || typeof element !== 'object') return undefined
  if (Array.isArray(element)) return element.map((child) => find(child, type)).find(Boolean)
  return element.type === type ? element : find(element.props?.children, type)
}

function button() { return find(WishlistButton({ product }), 'button') }

test.beforeEach(() => {
  submitting.current = false
  loading = false
  requests = []; notices = []; refreshedKeys = []; readArguments = []
  profileRead = { data: { data: { id: 'customer' } }, mutate: async () => {} }
  wishlistRead = { data: { data: { items: [], total: 0 } }, mutate: async () => {} }
  execute = async () => ({ success: true, status: 200, message: 'Saved by the server.', data: { changed: 1 } })
  refresh = async () => {}
})

test('guests get a sign-in link and membership reads stay disabled', () => {
  profileRead = { error: { status: 401 } }
  const guest = button()
  assert.equal(guest.props.asChild, true)
  assert.equal(find(guest, 'a').props.href, '/login')
  assert.deepEqual(readArguments, [[1, false, [product.id]]])
  assert.equal(requests.length, 0)
})

test('account and wishlist loading block writes', async () => {
  profileRead = { isLoading: true }
  let pending = button()
  assert.equal(pending.props.disabled, true)
  await pending.props.onClick()
  profileRead = { data: { data: { id: 'customer' } } }
  wishlistRead = { isLoading: true }
  pending = button()
  assert.equal(pending.props.disabled, true)
  await pending.props.onClick()
  assert.equal(requests.length, 0)
})

test('add uses the product ID, no body and the server message; refreshes only wishlist keys', async () => {
  await button().props.onClick()
  assert.deepEqual(requests, [['put', '/account/wishlist/backend-product-id']])
  assert.deepEqual(notices, [['Saved by the server.', 'success']])
  assert.deepEqual(refreshedKeys, keys.slice(0, 2))
  assert.deepEqual(readArguments, [[1, true, [product.id]]])
})

test('saved heart is red/filled and switches to DELETE; refreshed SWR data drives the next render', async () => {
  wishlistRead.data.data.items = [{ product_id: product.id }]
  const saved = button()
  assert.equal(saved.props['aria-pressed'], true)
  assert.match(saved.props.className, /aria-pressed:text-primary/)
  assert.equal(find(saved, 'heart').props.fill, 'currentColor')
  refresh = async () => { wishlistRead.data.data.items = [] }
  await saved.props.onClick()
  assert.deepEqual(requests, [['delete', '/account/wishlist/backend-product-id']])
  assert.equal(button().props['aria-pressed'], false)
})

test('failed write displays server errors without refreshing or changing membership', async () => {
  execute = async () => { throw new ApiError({ status: 404, message: 'Product was not found.' }) }
  await button().props.onClick()
  assert.deepEqual(notices, [['Product was not found.', 'failure']])
  assert.equal(refreshedKeys.length, 0)
  assert.equal(button().props['aria-pressed'], false)
})

test('a failed refresh remains a successful write and never resubmits it', async () => {
  refresh = async () => { throw Error('Refresh failed') }
  await button().props.onClick()
  assert.equal(requests.length, 1)
  assert.equal(notices[0][1], 'success')
  assert.equal(notices[1][1], 'warning')
  assert.equal(submitting.current, false)
})

test('SWR read errors after a write use read feedback and block another mutation', async () => {
  refresh = async () => { wishlistRead.error = { status: 503, message: 'Wishlist is temporarily unavailable.' } }
  await button().props.onClick()
  const view = WishlistButton({ product })
  assert.equal(find(view, 'feedback').props.message, 'Wishlist is temporarily unavailable.')
  assert.equal(find(view, 'button').props.disabled, true)
  assert.equal(requests.length, 1)
  assert.equal(notices[0][1], 'success')
})

test('duplicate clicks cannot create duplicate writes while the first operation is pending', async () => {
  let finish
  execute = () => new Promise((resolve) => { finish = resolve })
  const click = button().props.onClick
  const first = click()
  await click()
  assert.equal(requests.length, 1)
  finish({ message: null, data: { changed: 0 } })
  await first
  assert.equal(notices[0][1], 'success')
})

test('a new product or account uses shared read data, not a latched previous saved state', () => {
  wishlistRead.data.data.items = [{ product_id: product.id }]
  assert.equal(button().props['aria-pressed'], true)
  const different = find(WishlistButton({ product: { ...product, id: 'different-id' } }), 'button')
  assert.equal(different.props['aria-pressed'], false)
  wishlistRead.data.data.items = []
  assert.equal(button().props['aria-pressed'], false)
})
