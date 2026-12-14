import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { createRequire } from 'node:module'

import { sourceLoader } from './helpers/load-typescript.mjs'

const require = createRequire(import.meta.url)
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
let newsletterOpen = false
let account
let accountReads = 0
const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: ({ children, ...props }) => createElement('a', props, children) },
  '@/hooks/use-home-endpoint': { useStoreSettings: () => ({ data: { data: { store_name: '0210 Gold' } } }) },
  '@/hooks/use-account-endpoint': { useAccountProfile: () => { accountReads++; return account } },
  '@/stores/hooks/use-storefront-navigation': { useStoreFooter: () => ({ setNewsletterOpen: (open) => { newsletterOpen = open } }) },
  '@/stores/hooks/use-store-analytics': { useStoreAnalytics: () => ({ openPreferences: () => {} }) },
})
const { StorefrontFooter } = load('components/storefront/footer.tsx')

function findElement(element, predicate) {
  if (!element || typeof element !== 'object') return undefined
  if (Array.isArray(element)) {
    return element.map((child) => findElement(child, predicate)).find(Boolean)
  }
  return predicate(element) ? element : findElement(element.props?.children, predicate)
}

test('newsletter stays visible for guest and authenticated account states and opens the same popup', () => {
  for (const state of [{ error: { status: 401 } }, { data: { data: { id: 'signed-in' } } }]) {
    account = state
    newsletterOpen = false
    const element = StorefrontFooter({})
    const button = findElement(element, (node) => node.type === 'button' && node.props.children === 'Join the newsletter')
    assert.ok(button)
    button.props.onClick()
    assert.equal(newsletterOpen, true)
    const html = renderToStaticMarkup(element)
    assert.match(html, /0210 Gold/)
    assert.match(html, /src="\/brand\/0210\.svg"/)
    assert.doesNotMatch(html, /FM LUXE|text-\[20vw\]/)
  }
  assert.equal(accountReads, 0, 'newsletter visibility needs no new account/session request')
})

test('footer uses the full-width decorative 0210 vector with its original proportions', () => {
  const html = renderToStaticMarkup(StorefrontFooter({}))
  assert.match(html, /<img[^>]*alt=""[^>]*width="609"[^>]*height="220"[^>]*class="[^"]*h-auto w-full/)
  assert.match(html, /src="\/brand\/0210\.svg"/)
})

test('profile tabs suppress only their shared decoration and retain scroll/focus behavior', () => {
  const source = fs.readFileSync('components/profile/customer-profile.tsx', 'utf8')
  assert.match(source, /variant='line'/)
  assert.match(source, /scrollbar-hide/)
  assert.doesNotMatch(source, /scrollbar-width:thin/)
  for (const token of ['snap-x', 'snap-mandatory', 'overflow-x-auto', 'after:hidden',
    'shadow-none', 'border-b-primary', 'lg:border-b-0', 'lg:border-l',
    'lg:data-[state=active]:border-l-primary', 'focus-visible:ring-2']) {
    assert.ok(source.includes(token), token)
  }
})

test('analytics uses the new display brand but consent storage keeps its existing key', () => {
  const items = load('lib/analytics/items.ts')
  const item = items.catalogAnalyticsItem({ id: 'same-id', name: 'Ring', category: { name: 'Gold' }, display_price: { available: true, amount: 100 } })
  assert.equal(item.item_brand, '0210 Gold')
  assert.equal(item.item_id, 'same-id')
  assert.equal(load('lib/analytics/consent.ts').consentStorageKey, 'fm-luxe-analytics-consent')
})

test('brand variants preserve the original SVG dimensions and palette', () => {
  const { BrandLogo } = load('components/brand-logo.tsx')
  const theme = fs.readFileSync('app/globals.css', 'utf8')
  assert.match(theme, /--primary: #580E24;/i)
  assert.match(theme, /--ring: var\(--primary\)/)
  for (const [variant, color] of [
    ['primary', '#580e24'], ['stacked', '#580e24'], ['inverse', '#fcfaf7'], ['print', '#000000'],
  ]) {
    const { src, width, height } = BrandLogo({ variant, className: 'h-auto' }).props
    const svg = fs.readFileSync('public' + src, 'utf8')
    assert.ok(svg.includes('viewBox="0 0 ' + width + ' ' + height + '"'))
    assert.ok(svg.includes(color))
  }
})

test('waybill prints the black jewellery mark and escapes customer input', () => {
  const receipt = sourceLoader({
    '@/components/index/shop/shop-data': { formatNaira: String },
  })('components/admin/order-receipt.ts')
  const html = receipt.createOrderReceiptHtml({
    id: 'example', order_number: 1, created_at: '2026-12-14', order_items: [], customer_name: '<sample>',
  })
  assert.match(html, /src="\/brand\/0210-gold-black\.svg"/)
  assert.match(html, /&lt;sample&gt;/)
  assert.doesNotMatch(html, /<sample>/)
})
