import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

let records = []
const load = sourceLoader({
  '@/lib/catalog/server': { readCatalog: async () => records },
  '@/lib/site-url': { isSiteIndexable: () => true, getCanonicalSiteUrl: () => 'https://example.org' },
  './site-url': { isSiteIndexable: () => true, getCanonicalSiteUrl: () => 'https://example.org' },
  '@/components/storefront/navigation-link': { default: 'a' },
  '@/components/ui/button': { Button: ({ children }) => children },
  'next/image': { default: ({ src, alt }) => createElement('img', { src, alt }) },
})
const { publicCollections } = load('lib/catalog/public-collections.ts')
const page = load('app/(index)/categories/page.tsx')
const category = {
  id: 'rings', name: 'Rings', slug: 'rings', category_type: 'Gold', is_active: true,
  is_featured: true, product_count: 1, description: '  Polished bands  ', sku_code: 'RG',
  images: [{ url: 'https://example.org/cover.jpg', alt: 'Gold bands' }],
}

test('public cards preserve server order, omit inactive categories and link by slug', async () => {
  records = [
    category,
    { ...category, is_active: false, name: 'Hidden' },
    { ...category, name: 'Anklets', id: 'anklets', slug: 'anklets', product_count: 0, is_featured: false, images: [] },
  ]
  const html = renderToStaticMarkup(await page.default())
  assert.match(html, /Featured · Gold · 1 design/)
  assert.match(html, /alt="Gold bands"/)
  assert.match(html, /Polished bands/)
  assert.doesNotMatch(html, /Hidden|RG/)
  assert.ok(html.indexOf('Rings') < html.indexOf('Anklets'))
  assert.match(html, /href="\/categories\/rings"/)
  assert.match(html, /No pieces listed yet/)
  assert.match(html, /View collection/)
  const metadata = await page.generateMetadata()
  assert.equal(metadata.robots.index, true)
  assert.equal(metadata.alternates.canonical, 'https://example.org/categories')
})

test('missing counts never imply zero and malformed counts or paths are rejected', async () => {
  records = [{ ...category, product_count: undefined }]
  assert.doesNotMatch(renderToStaticMarkup(await page.default()), /No pieces listed|undefined/)
  assert.throws(() => publicCollections([{ ...category, product_count: -1 }]))
  assert.throws(() => publicCollections([{ ...category, slug: '../shop' }]))
})

test('empty collection index stays noindex with a shop link', async () => {
  records = []
  assert.match(renderToStaticMarkup(await page.default()), /href="\/shop"/)
  assert.equal((await page.generateMetadata()).robots.index, false)
})
