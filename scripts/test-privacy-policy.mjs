import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({ '@/components/storefront/navigation-link': { default: 'a' } })
const { default: PrivacyPage, metadata } = load('app/(index)/privacy-policy/page.tsx')
const html = renderToStaticMarkup(PrivacyPage())

test('privacy contact, complaint rights and policy navigation are available without signing in', () => {
  assert.match(html, /Osogbo, Osun State, Nigeria/)
  assert.ok(html.includes('href="tel:+2349078472701"'))
  assert.match(html, /0907 847 2701/)
  assert.match(html, /Nigeria Data Protection Commission/)
  for (const path of ['/contact', '/profile', '/terms-and-conditions']) {
    assert.ok(html.includes('href="' + path + '"'))
    assert.ok(fs.existsSync('app/(index)' + path + '/page.tsx'))
  }
})

test('privacy disclosures reflect checkout, account and public review behaviour', () => {
  assert.match(html, /Previous orders keep the delivery details/)
  assert.match(html, /approved review can show your first name/)
  assert.match(html, /guest order does not create an account/)
  assert.match(html, /test mode/)
  assert.match(html, /Bachs/)
  assert.match(html, /When order emails are enabled/)
  assert.match(html, /Resend/)
  assert.match(html, /does not subscribe you to marketing/)
  assert.doesNotMatch(html, /not fully connected/)
})

test('cookie lifetimes, optional analytics and required records remain distinct', () => {
  assert.match(html, /cookie for up to 30 days/)
  assert.match(html, /Google Analytics loads only after you accept/)
  assert.match(html, /choice for up to 180 days/)
  assert.match(html, /Analytics preferences/)
  assert.match(html, /required accounting records for at least six years after the relevant year of assessment/)
  assert.doesNotMatch(html, /<script/)
})

test('privacy page has accessible section headings and uses the shared metadata and analytics title', () => {
  assert.equal(html.match(/<h1 /g).length, 1)
  assert.ok(html.includes('>' + metadata.title + '</h1>'))
  assert.equal(metadata.description, metadata.openGraph.description)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/privacy-policy').title, metadata.title)
  const labels = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(match => match[1])
  assert.equal(labels.length, html.match(/<section /g).length)
  assert.equal(new Set(labels).size, labels.length)
  for (const id of labels) assert.ok(html.includes('id="' + id + '"'))
})
