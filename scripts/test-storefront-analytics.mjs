import assert from 'node:assert/strict'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

const consentState = { choice: null, ready: false }
const load = sourceLoader({ '@/stores/analytics-consent': {
  useAnalyticsConsentStore: { getState: () => consentState },
} })
const config = load('lib/analytics/config.ts')
const consent = load('lib/analytics/consent.ts')
const events = load('lib/analytics/events.ts')
const items = load('lib/analytics/items.ts')
const calls = []
globalThis.window = {
  location: { origin: 'https://shop.example', pathname: '/shop', search: '?email=private@example.invalid', hash: '#token=secret' },
  gtag: (...args) => calls.push(args),
}
const item = { item_id: 'backend-product', item_name: 'Gold ring', item_brand: '0210 Gold', quantity: 2, price: 1250.5 }

test.beforeEach(() => {
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = 'G-TEST123'
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = 'true'
  Object.assign(consentState, { choice: 'accepted', ready: true })
  window.location.pathname = '/shop'
  calls.length = 0
  events.resetAnalyticsViews()
})

test('missing ID, disabled or malformed configuration produces no events', () => {
  for (const id of ['', 'bad-id', 'G-<script>']) {
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = id
    assert.equal(config.analyticsMeasurementId(), null)
    assert.equal(events.trackPageView(), false)
  }
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = 'G-TEST123'
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED = 'false'
  assert.equal(events.trackPageView(), false)
  assert.equal(calls.length, 0)
})

test('policy views stay consent-gated and unknown paths do not emit page views', () => {
  for (const path of ['/terms-and-conditions', '/return-policy', '/privacy-policy', '/shipping-information']) {
    window.location.pathname = path
    consentState.choice = 'rejected'
    assert.equal(events.trackPageView(), false)
    consentState.choice = 'accepted'
    assert.equal(events.trackPageView(), true)
    assert.equal(calls.at(-1)[2].page_location, `https://shop.example${path}`)
  }
  const eventCount = calls.length
  window.location.pathname = '/unknown-customer-supplied-path'
  assert.equal(events.trackPageView(), false)
  assert.equal(calls.length, eventCount)
  assert.doesNotMatch(JSON.stringify(calls), /private@|secret|unknown-customer/)
})

test('no consent, rejection and a tag that is not ready cannot queue events', () => {
  for (const choice of [null, 'rejected']) {
    consentState.choice = choice
    events.trackEcommerce('select_item', [item])
  }
  consentState.choice = 'accepted'
  consentState.ready = false
  events.trackPageView()
  assert.equal(calls.length, 0)
  consentState.ready = true
  events.trackPageView()
  assert.equal(calls.length, 1)
  assert.equal(calls[0][1], 'page_view')
})

test('consent persistence expires at 180 days and tolerates malformed/blocked storage', () => {
  let saved
  consent.saveAnalyticsConsent({ setItem: (_, value) => { saved = value } }, 'accepted')
  const value = JSON.parse(saved)
  const expires = value.expiresAt
  assert.deepEqual(Object.keys(value).sort(), ['choice', 'expiresAt', 'version'])
  assert.equal(consent.readAnalyticsConsent({ getItem: () => saved }, expires - 1), 'accepted')
  assert.equal(consent.readAnalyticsConsent({ getItem: () => saved }, expires), null)
  for (const invalid of ['{', '{}', '{"choice":"accepted","version":999,"expiresAt":9999999999999}']) {
    assert.equal(consent.readAnalyticsConsent({ getItem: () => invalid }), null)
  }
  assert.equal(consent.readAnalyticsConsent({ getItem: () => { throw Error('blocked') } }), null)
  assert.doesNotThrow(() => consent.saveAnalyticsConsent({ setItem: () => { throw Error('blocked') } }, 'rejected'))
})

test('page payload strips query, fragment and referrer; private routes emit nothing', () => {
  events.trackPageView()
  const payload = calls[0][2]
  assert.equal(payload.page_location, 'https://shop.example/shop')
  assert.equal(payload.page_referrer, '')
  assert.doesNotMatch(JSON.stringify(calls), /private@|secret|token=/)
  for (const path of ['/login', '/signup', '/profile', '/track-order', '/admin/products', '/auth/google/callback']) {
    window.location.pathname = path
    assert.equal(events.trackPageView(), false)
  }
  window.location.pathname = '/products/gold-ring'
  events.trackPageView()
  assert.equal(calls.at(-1)[2].page_location, 'https://shop.example/products/[slug]')
})

test('view deduplication survives effect replay and repeated SWR data; navigation permits a new view', () => {
  events.trackPageView()
  events.trackPageView()
  events.trackEcommerce('view_item_list', [item], 'shop', 'list:shop:one')
  events.trackEcommerce('view_item_list', [item], 'shop', 'list:shop:one')
  assert.equal(calls.length, 2)
  events.trackEcommerce('view_item_list', [item], 'shop', 'list:shop:two')
  assert.equal(calls.length, 3)
  window.location.pathname = '/categories'
  events.trackPageView()
  window.location.pathname = '/shop'
  events.trackPageView()
  assert.equal(calls.length, 5)
  window.location.pathname = '/categories/rings'
  events.trackEcommerce('view_item_list', [item], 'collection', 'list:collection:q=private')
  assert.equal(calls.at(-1)[2].item_list_id, 'collection')
  assert.doesNotMatch(JSON.stringify(calls.at(-1)), /private/)
})

test('money uses NGN and quantity deltas; unknown prices omit price and total', () => {
  events.trackEcommerce('add_to_cart', [item])
  assert.equal(calls[0][2].currency, 'NGN')
  assert.equal(calls[0][2].value, undefined)
  assert.equal(calls[0][2].items[0].item_id, 'backend-product')
  events.trackEcommerce('remove_from_cart', [{ ...item, quantity: 1 }])
  assert.equal(calls[1][2].value, undefined)
  const product = { id: 'server-id', name: 'Ring', category: { name: 'Gold' }, display_price: { available: false, amount: null } }
  const unknownPrice = items.catalogAnalyticsItem(product)
  assert.equal(unknownPrice.price, undefined)
  events.trackEcommerce('view_item', [unknownPrice])
  assert.equal(calls[2][2].value, undefined)
  assert.doesNotMatch(JSON.stringify(calls[2]), /"price":0/)
})

test('cart mapping retains the backend product ID, selected options and requested delta', () => {
  const result = items.cartAnalyticsItem({ product: { id: 'real-id', name: 'Ring', category: 'Gold', price: 500 }, quantity: 4, unitPrice: 999, selectedKarat: '18k' }, 1, { unit_price: '750.00' })
  assert.equal(result.item_id, 'real-id')
  assert.equal(result.quantity, 1)
  assert.equal(result.price, 750)
  assert.equal(result.item_variant, '18k')
})

test('withdrawal cookie cleanup removes accessible analytics cookies, not session cookies', () => {
  const writes = []
  globalThis.document = {}
  Object.defineProperty(document, 'cookie', { get: () => '_ga=one; fmluxe_session=private; _ga_TEST=two', set: (value) => writes.push(value) })
  window.location.hostname = 'shop.example'
  consent.clearAnalyticsCookies()
  assert.ok(writes.some((cookie) => cookie.startsWith('_ga=')))
  assert.ok(writes.every((cookie) => !cookie.startsWith('fmluxe_session=')))
  assert.ok(writes.every((cookie) => cookie.includes('Max-Age=0')))
})
