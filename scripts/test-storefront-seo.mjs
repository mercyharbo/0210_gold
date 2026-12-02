import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const site = load('lib/site-url.ts')
const seo = load('lib/seo.ts')

function environment(t, values = {}) {
  const settings = { SITE_URL: '', SITE_INDEXABLE: '', VERCEL_ENV: '', NODE_ENV: 'production', ...values }
  for (const [key, value] of Object.entries(settings)) {
    const previous = process.env[key]
    process.env[key] = value
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous)
  }
}

test('indexing defaults off; missing or unsafe launch domains cannot enable it', (t) => {
  environment(t, { SITE_INDEXABLE: 'true' })
  for (const url of ['', 'not-url', 'http://shop.example', 'https://localhost',
    'https://127.0.0.1', 'https://user:password@shop.example', 'https://shop.example/path', 'https://shop.example/?token=x']) {
    process.env.SITE_URL = url
    assert.equal(site.isSiteIndexable(), false, url)
    assert.equal(site.getCanonicalSiteUrl(), undefined, url)
  }
})

test('launch requires an explicit flag; preview and development stay noindex', (t) => {
  environment(t, { SITE_URL: 'https://shop.example/' })
  assert.equal(site.isSiteIndexable(), false)
  process.env.SITE_INDEXABLE = 'true'
  assert.equal(site.isSiteIndexable(), true)
  process.env.VERCEL_ENV = 'preview'
  assert.equal(site.isSiteIndexable(), false)
  process.env.VERCEL_ENV = 'production'
  process.env.NODE_ENV = 'development'
  assert.equal(site.isSiteIndexable(), false)
})

test('public canonical is absent without a confirmed domain and filters stay noindex after launch', (t) => {
  environment(t)
  assert.equal(seo.publicMetadata('Shop', 'Collection', '/shop').alternates.canonical, null)
  process.env.SITE_URL = 'https://shop.example'
  assert.equal(seo.publicMetadata('Shop', 'Collection', '/shop').alternates.canonical, null)
  process.env.SITE_INDEXABLE = 'true'
  const shop = seo.publicMetadata('Shop', 'Collection', '/shop')
  assert.equal(shop.alternates.canonical, 'https://shop.example/shop')
  assert.equal(shop.robots.googleBot.index, true)
  assert.equal(seo.publicMetadata('Shop', 'Collection', '/shop', true).robots.index, false)
  assert.equal(seo.privateRobots.googleBot.index, false)
})

test('prelaunch sitemap is empty without fetching catalog; launch includes FAQ and active product reads', async (t) => {
  environment(t)
  let reads = 0
  const sitemapLoad = sourceLoader({
    '@/lib/supabase/server': {},
    '@/lib/auth/provider': { getAuthProvider: () => 'neon' },
    '@/lib/catalog/server': { readCatalog: async () => {
      reads++
      return { items: [{ slug: 'gold-ring', updated_at: '2026-12-01T00:00:00Z' }], total: 1, page_size: 100 }
    } },
  })
  const sitemap = sitemapLoad('app/sitemap.ts').default
  assert.deepEqual(await sitemap(), [])
  assert.equal(reads, 0)
  process.env.SITE_URL = 'https://shop.example'
  process.env.SITE_INDEXABLE = 'true'
  const urls = (await sitemap()).map((route) => route.url)
  assert.ok(urls.includes('https://shop.example/faq'))
  assert.ok(urls.includes('https://shop.example/terms-and-conditions'))
  assert.ok(urls.includes('https://shop.example/return-policy'))
  assert.ok(urls.includes('https://shop.example/privacy-policy'))
  assert.ok(urls.includes('https://shop.example/shipping-information'))
  assert.equal(urls.some((url) => /not-found|\/404/.test(url)), false)
  assert.ok(urls.includes('https://shop.example/products/gold-ring'))
  assert.equal(urls.some((url) => /profile|checkout|track-order/.test(url)), false)
  assert.equal(reads, 1)
})

test('robots permits reading noindex pages and only advertises sitemap after launch', (t) => {
  environment(t)
  const robots = load('app/robots.ts').default
  assert.equal(robots().rules.allow, '/')
  assert.equal(robots().sitemap, undefined)
  process.env.SITE_URL = 'https://shop.example'
  process.env.SITE_INDEXABLE = 'true'
  assert.equal(robots().sitemap, 'https://shop.example/sitemap.xml')
})

test('HTTP noindex protects every prelaunch page and private routes after launch', async (t) => {
  environment(t)
  const config = load('next.config.ts').default
  assert.deepEqual(await config.headers(), [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }])
  process.env.SITE_URL = 'https://shop.example'
  process.env.SITE_INDEXABLE = 'true'
  const sources = (await config.headers()).map((rule) => rule.source)
  for (const pathname of ['/admin', '/profile', '/login', '/verify-email', '/cart', '/checkout',
    '/order-success', '/payment-status', '/track-order']) {
    assert.ok(sources.includes(`${pathname}/:path*`))
  }
  assert.equal(sources.includes('/:path*'), false)
})

test('root does not restrict zoom or inherit a homepage canonical', () => {
  const source = fs.readFileSync('app/layout.tsx', 'utf8')
  assert.doesNotMatch(source, /maximumScale|userScalable|UK jewellery|'GB'/)
  assert.match(source, /alternates: \{ canonical: null \}/)
})

test('both not-found boundaries override public indexing and inherited canonicals', () => {
  const boundaryLoad = sourceLoader({
    '@/components/storefront/not-found-content': {},
    '@/lib/fonts/storefront': { generalSans: { className: 'general-sans' } },
  })
  for (const file of ['app/not-found.tsx', 'app/(index)/not-found.tsx']) {
    const { metadata } = boundaryLoad(file)
    assert.equal(metadata.robots.index, false)
    assert.equal(metadata.robots.googleBot.index, false)
    assert.equal(metadata.alternates.canonical, null)
  }
})

test('missing product calls notFound; dependency failures remain errors rather than false 404s', async () => {
  class CatalogReadError extends Error {
    constructor(status) {
      super('Catalog unavailable')
      this.status = status
    }
  }
  const missing = new Error('NEXT_NOT_FOUND')
  let failure = new CatalogReadError(404)
  const productLoad = sourceLoader({
    'next/navigation': { notFound: () => { throw missing } },
    '@/components/catalog/product-detail': {},
    '@/lib/catalog/server': { CatalogReadError, readCatalog: async () => { throw failure } },
  })
  const route = productLoad('app/(index)/products/[slug]/page.tsx')
  const props = { params: Promise.resolve({ slug: 'missing-piece' }) }
  await assert.rejects(route.default(props), (error) => error === missing)
  await assert.rejects(route.generateMetadata(props), (error) => error === missing)
  failure = new CatalogReadError(503)
  await assert.rejects(route.default(props), (error) => error === failure)
})
