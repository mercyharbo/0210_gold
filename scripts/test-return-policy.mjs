import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({ '@/components/storefront/navigation-link': { default: 'a' } })
const { default: ReturnPage, metadata } = load('app/(index)/return-policy/page.tsx')
const { refundProgress } = load('lib/commerce/order-confirmation.ts')
const html = renderToStaticMarkup(ReturnPage())

test('declined-order instructions match the customer-facing refund states', () => {
  for (const state of ['confirmed', 'processing', 'submitting', 'requested', 'failed', 'review', 'manual', null]) {
    assert.ok(html.includes(refundProgress(state).label))
  }
  assert.match(html, /full amount you paid, including any delivery fee/)
  assert.match(html, /manual follow-up/)
  assert.match(html, /independently verify repayment/)
  assert.match(html, /test mode/)
  assert.match(html, /guest order/)
})

test('the policy separates voluntary returns from protected remedies', () => {
  assert.match(html, /three months of delivery/)
  assert.match(html, /cost and risk of the return/)
  assert.match(html, /repair, replacement or refund/)
  assert.match(html, /beyond your legal rights/)
  assert.match(html, /without them/)
  assert.match(html, /Missing original packaging/)
  assert.match(html, /https:\/\/fccpc\.gov\.ng\/consumers\/complaint-handling\//)
})

test('return page includes support, tracking and policy links and labelled sections', () => {
  assert.equal(html.match(/<h1 /g).length, 1)
  assert.ok(html.includes('>' + metadata.title + '</h1>'))
  assert.equal(metadata.description, metadata.openGraph.description)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/return-policy').path, '/return-policy')
  for (const path of ['/contact', '/track-order', '/terms-and-conditions']) {
    assert.ok(html.includes('href="' + path + '"'))
    assert.ok(fs.existsSync('app/(index)' + path + '/page.tsx'))
  }
  const labels = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(match => match[1])
  assert.equal(labels.length, html.match(/<section /g).length)
  assert.equal(new Set(labels).size, labels.length)
  for (const label of labels) assert.ok(html.includes('id="' + label + '"'))
})
