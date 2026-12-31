import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({ '@/components/storefront/navigation-link': { default: 'a' } })
const { default: TermsPage, metadata } = load('app/(index)/terms-and-conditions/page.tsx')
const html = renderToStaticMarkup(TermsPage())

test('terms distinguish pricing, quotes and reservations', () => {
  assert.match(html, /Nigerian naira/)
  assert.match(html, /selling rate per gram/)
  assert.match(html, /rate includes workmanship/)
  assert.match(html, /quote expires after 5 minutes and does not reserve stock/)
  assert.match(html, /payment window lasts 30 minutes/)
  assert.match(html, /does not change the total on an existing order/)
})

test('terms distinguish test checkout, payment confirmation and order acceptance', () => {
  assert.match(html, /test mode/)
  assert.match(html, /full payment/)
  assert.match(html, /pending acceptance/)
  assert.match(html, /within 24 hours of payment/)
  assert.match(html, /within 7 calendar days of payment/)
  assert.match(html, /includes supplier confirmation/)
  assert.match(html, /full amount paid, including any delivery fee/)
  assert.match(html, /Cancel unfinished order/)
  assert.match(html, /Nigerian consumer law/)
})

test('terms include labelled sections, public metadata and working route destinations', () => {
  assert.equal(html.match(/<h1 /g).length, 1)
  assert.ok(html.includes('>' + metadata.title + '</h1>'))
  assert.equal(metadata.description, metadata.openGraph.description)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/terms-and-conditions').title, metadata.title)
  const labels = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(match => match[1])
  assert.equal(labels.length, html.match(/<section /g).length)
  assert.equal(new Set(labels).size, labels.length)
  for (const id of labels) assert.ok(html.includes('id="' + id + '"'))
  for (const path of ['/return-policy', '/track-order', '/shipping-information', '/contact', '/privacy-policy', '/faq']) {
    assert.ok(html.includes('href="' + path + '"'))
    assert.ok(fs.existsSync('app/(index)' + path + '/page.tsx'))
  }
})
