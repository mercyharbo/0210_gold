import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

const routes = ['', 'shop', 'new-arrivals', 'categories', 'products/[slug]', 'profile',
  'cart', 'checkout', 'about', 'contact', 'faq', 'order-success', 'payment-status',
  'track-order', 'terms-and-conditions', 'return-policy', 'privacy-policy', 'shipping-information']

function findElement(element, predicate) {
  if (!element || typeof element !== 'object') return undefined
  if (Array.isArray(element)) return element.map((child) => findElement(child, predicate)).find(Boolean)
  return predicate(element) ? element : findElement(element.props?.children, predicate)
}

test('every storefront page has its own loading entry and a safe working route retry', () => {
  const load = sourceLoader({ '@/components/storefront/page-error': { StorefrontPageError: () => null } })
  for (const route of routes) {
    const directory = `app/(index)${route ? `/${route}` : ''}`
    assert.ok(fs.existsSync(`${directory}/loading.tsx`), `${route}: loading`)
    const source = fs.readFileSync(`${directory}/error.tsx`, 'utf8')
    assert.doesNotMatch(source, /console\.|error\.message|reset\(/)
    let attempts = 0
    const fallback = load(`${directory}/error.tsx`).default({
      error: new Error('private provider details'),
      unstable_retry: () => { attempts++ },
    })
    assert.equal(typeof fallback.props.heading, 'string')
    assert.equal(JSON.stringify(fallback.props).includes('private provider'), false)
    fallback.props.onRetry()
    assert.equal(attempts, 1)
  }
})

test('home initial loading has no analytics activity; stale products survive loading and errors', () => {
  let state = { isLoading: true }
  let refreshes = 0
  let analytics = 0
  function GridLoading() {}
  function ProductCard() {}
  function Feedback() {}
  const load = sourceLoader({
    '@/hooks/use-home-endpoint': { useHomeProducts: () => ({ mutate: () => { refreshes++ }, ...state }) },
    '@/hooks/use-analytics-impression': { useAnalyticsImpression: () => null },
    '@/lib/analytics/items': { catalogAnalyticsItem: () => ({}) },
    '@/lib/analytics/events': { trackEcommerce: () => { analytics++ } },
    '@/components/ui/api-feedback': { ApiFeedback: Feedback },
    './product-card': { HomeProductCard: ProductCard },
    './product-section-loading': { HomeProductGridLoading: GridLoading },
  })
  const { HomeProductSection } = load('components/home/product-section.tsx')
  let element = HomeProductSection({ section: 'arrivals' })
  assert.ok(findElement(element, (node) => node.type === GridLoading))
  assert.equal(analytics, 0)

  state = { isLoading: true, data: { data: { items: [{ id: 'test-product' }] } }, error: { message: 'Read failed' } }
  element = HomeProductSection({ section: 'arrivals' })
  assert.equal(findElement(element, (node) => node.type === GridLoading), undefined)
  assert.ok(findElement(element, (node) => node.type === ProductCard))
  const feedback = findElement(element, (node) => node.type === Feedback)
  assert.equal(feedback.props.message, 'Read failed')
  feedback.props.onRetry()
  assert.equal(refreshes, 1)
})

test('collection placeholders only replace missing initial data, not stale collections', () => {
  let state = { isLoading: true }
  function CollectionsLoading() {}
  function Feedback() {}
  const load = sourceLoader({
    '@/hooks/use-home-endpoint': { useHomeCollections: () => ({ mutate: () => {}, ...state }) },
    '@/lib/catalog/home-collections': { selectHomeCollections: (categories) => categories },
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/api-feedback': { ApiFeedback: Feedback },
    './home-loading': { HomeCollectionsLoading: CollectionsLoading },
  })
  const { HomeCollections } = load('components/home/collections.tsx')
  let element = HomeCollections({ start: 0 })
  assert.ok(findElement(element, (node) => node.type === CollectionsLoading))
  state = { isLoading: true, data: { data: [{ id: 'test-category', name: 'Test collection', slug: 'test', images: [] }] }, error: { message: 'Refresh failed' } }
  element = HomeCollections({ start: 0 })
  assert.equal(findElement(element, (node) => node.type === CollectionsLoading), undefined)
  assert.ok(findElement(element, (node) => node.type === 'article'))
  assert.equal(findElement(element, (node) => node.type === Feedback).props.message, 'Refresh failed')
})

test('profile initial loading and SWR failures recover without clearing a restored profile', () => {
  let state = { isLoading: true }
  let refreshes = 0
  function ProfileLoading() {}
  function Feedback() {}
  const stubs = {
    react: { useState: (value) => [value, () => {}], useRef: () => ({ current: null }),
      useEffect: () => {}, useSyncExternalStore: (_subscribe, _client, server) => server() },
    'next/navigation': { useSearchParams: () => ({ get: () => null }) },
    '@/hooks/use-account-endpoint': { useAccountProfile: () => ({ mutate: () => { refreshes++ }, ...state }) },
    '@/lib/validations/account-profile': { profileDisplayName: () => 'Test customer' },
    '@/components/ui/tabs': { Tabs: 'tabs', TabsList: 'tab-list', TabsTrigger: 'tab-trigger', TabsContent: 'tab-content' },
    '@/components/ui/api-feedback': { ApiFeedback: Feedback },
    '@/components/storefront/navigation-link': { default: 'a' },
    './profile-loading': { ProfileLoading },
  }
  for (const [file, name] of [['profile-addresses-tab', 'ProfileAddressesTab'],
    ['profile-information-card', 'ProfileInformationCard'], ['profile-orders-tab', 'ProfileOrdersTab'],
    ['profile-notifications-tab', 'ProfileNotificationsTab'],
    ['profile-preferences-tab', 'ProfilePreferencesTab'], ['profile-reviews-tab', 'ProfileReviewsTab'],
    ['profile-tab-content', 'ProfileSecurity'], ['profile-wishlist-tab', 'ProfileWishlistTab']]) {
    stubs[`./${file}`] = { [name]: () => null }
  }
  const { CustomerProfile } = sourceLoader(stubs)('components/profile/customer-profile.tsx')
  assert.equal(CustomerProfile().type, ProfileLoading)
  state = { error: { message: 'Profile read failed' } }
  let element = CustomerProfile()
  const feedback = findElement(element, (node) => node.type === Feedback)
  assert.equal(feedback.props.message, 'Profile read failed')
  feedback.props.onRetry()
  assert.equal(refreshes, 1)

  state = { ...state, isLoading: true, data: { data: { id: 'test-customer', email: 'test@example.invalid' } } }
  element = CustomerProfile()
  assert.notEqual(element.type, ProfileLoading)
  assert.ok(findElement(element, (node) => node.type === 'tabs'))
  assert.ok(findElement(element, (node) => node.type === 'tab-trigger' && node.props.value === 'notifications'))
  for (const status of [401, 403, 404, 409]) {
    state.error = { status, message: 'Access denied' }
    element = CustomerProfile()
    assert.ok(!findElement(element, (node) => node.type === 'tabs'))
    assert.doesNotMatch(JSON.stringify(element), /test@example.invalid|Test customer/)
    if (status === 401) assert.match(JSON.stringify(element), /Sign in again/)
  }
})
