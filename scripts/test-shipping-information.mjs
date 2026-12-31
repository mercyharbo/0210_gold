import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const settings = {
  store_name: '0210 Gold', primary_currency: 'NGN', support_email: '', support_phone: '',
  store_address: '', whatsapp_number: '', business_hours: '', gbp_rate: '0', usd_rate: '0',
  local_shipping_fee: '0', free_shipping_threshold: '0', uk_shipping_rate_per_kg: '0',
  delivery_coverage: '', delivery_min_days: null, delivery_max_days: null, delivery_day_type: null,
}

async function shipping(data) {
  const load = sourceLoader({
    '@/lib/catalog/home': { readStoreSettings: async () => data },
    '@/components/storefront/navigation-link': { default: 'a' },
  })
  const { ShippingContent } = load('components/policies/shipping-content.tsx')
  return renderToStaticMarkup(await ShippingContent())
}

test('shows configured delivery coverage as text and formats the checkout fee modes', async () => {
  const included = await shipping({ ...settings, delivery_coverage: 'Area A & Area B' })
  assert.match(included, /Area A &amp; Area B/)
  assert.match(included, /Delivery is included/)
  const flat = { ...settings, local_shipping_fee: '2500.50' }
  assert.match(await shipping(flat), /₦2,500.50 per order/)
  assert.doesNotMatch(await shipping(flat), /waive/)
  const threshold = await shipping({ ...flat, free_shipping_threshold: '100000' })
  assert.match(threshold, /₦2,500.50 per order.*₦100,000.00/)
})

test('both order types share one payment-based estimate including supplier confirmation', async () => {
  const conflicting = { ...settings, delivery_min_days: 2, delivery_max_days: 9, delivery_day_type: 'business' }
  for (const data of [undefined, settings, conflicting]) {
    const html = await shipping(data)
    assert.match(html, /both in-stock and supplier orders within 7 calendar days of payment/)
    assert.match(html, /within 24 hours of payment/)
    assert.match(html, /7-day estimate includes this check/)
    assert.doesNotMatch(html, /business days|7 calendar days after acceptance/)
  }
})

test('missing or invalid public terms never imply a waived delivery fee', async () => {
  for (const data of [undefined, {}, { ...settings, local_shipping_fee: 'invalid' }, { ...settings, free_shipping_threshold: '200' }]) {
    const html = await shipping(data)
    assert.doesNotMatch(html, /Delivery is included|₦/)
    assert.match(html, /confirm the fee and expected arrival date/)
    assert.match(html, /test mode/)
  }
})

test('shipping includes tracking access, support and return routes and keeps policy dates separate', async () => {
  const html = await shipping(settings)
  assert.match(html, /Pending acceptance/)
  assert.match(html, /original browser/)
  assert.match(html, /31 December 2026/)
  for (const route of ['/contact', '/track-order', '/return-policy']) {
    assert.ok(html.includes('href="' + route + '"'))
    assert.ok(fs.existsSync('app/(index)' + route + '/page.tsx'))
  }
  for (const [, id] of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
    assert.ok(html.includes('id="' + id + '"'))
  }
  const load = sourceLoader({ '@/components/storefront/navigation-link': { default: 'a' } })
  const { PolicyArticle } = load('components/policies/policy-article.tsx')
  const other = renderToStaticMarkup(PolicyArticle({
    title: 'Other policy', sections: [], introduction: '', relatedPolicy: { href: '/faq', label: 'FAQ' },
  }))
  assert.match(other, /2 December 2026/)
  assert.doesNotMatch(other, /track-order/)
})
