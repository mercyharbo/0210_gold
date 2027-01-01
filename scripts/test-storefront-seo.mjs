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
    'https://127.0.0.1', 'https://192.168.0.1', 'https://preview.localhost', 'https://shop.internal',
    'https://shop.example:4443', 'https://user:password@shop.example', 'https://shop.example/path', 'https://shop.example/?token=x']) {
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
  const robots = async () => (await config.headers()).filter(rule => rule.headers.some(h => h.key === 'X-Robots-Tag'))
  const protection = (await config.headers()).find(rule => rule.headers.some(h => h.key === 'X-Frame-Options'))
  assert.equal(protection.source, '/:path*')
  assert.equal(protection.headers.find(h => h.key === 'X-Content-Type-Options').value, 'nosniff')
  assert.deepEqual(await robots(), [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }])
  process.env.SITE_URL = 'https://shop.example'
  process.env.SITE_INDEXABLE = 'true'
  const sources = (await robots()).map((rule) => rule.source)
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

test('collections and shop expose distinct page URLs and protect filters and empty results', async (t) => {
  environment(t, { SITE_URL: 'https://shop.example', SITE_INDEXABLE: 'true' })
  let items = [{ slug: 'ring' }]
  let unavailable = false
  const routes = sourceLoader({
    'server-only': {},
    'next/navigation': { notFound() { throw Error('missing') }, unstable_rethrow() {} },
    '@/components/catalog/browse': {},
    './server': {
      CatalogReadError: Error,
      async readCatalog(path) {
        if (!path.startsWith('categories')) return { items }
        if (unavailable) throw Error('offline')
        return [{
          slug: 'rings', name: 'Rings', is_active: true,
          filter_options: path === 'categories?filters_for=rings'
            ? { sizes: ['7.5'], colors: ['gold'], gold_karats: ['18k'] }
            : null,
        }]
      },
    },
  })
  const collection = routes('app/(index)/categories/[slug]/page.tsx')
  const props = (query = {}, slug = 'rings') => ({
    params: Promise.resolve({ slug }), searchParams: Promise.resolve(query),
  })
  assert.equal((await collection.default(props())).props.query.category, 'rings')
  const scoped = await collection.default(props({ category: 'watches', size: '7.5', in_stock: 'true' }))
  assert.equal(scoped.props.query.category, 'rings')
  assert.equal(scoped.props.query.size, '7.5')
  assert.deepEqual(scoped.props.collection.options.gold_karats, ['18k'])
  const shop = routes('app/(index)/shop/page.tsx')
  for (const key of ['min_price', 'max_price', 'size', 'gold_karat', 'in_stock', 'color']) {
    const metadata = await shop.generateMetadata(props({ [key]: '1', page: '2' }))
    assert.equal(metadata.robots.index, false)
    assert.equal(metadata.alternates.canonical, 'https://shop.example/shop')
    const collectionMetadata = await collection.generateMetadata(props({ [key]: '1', page: '2' }))
    assert.equal(collectionMetadata.robots.index, false)
    assert.equal(collectionMetadata.alternates.canonical, 'https://shop.example/categories/rings')
  }
  for (const [route, path] of [[collection, '/categories/rings'], [routes('app/(index)/shop/page.tsx'), '/shop']]) {
    const first = await route.generateMetadata(props())
    const second = await route.generateMetadata(props({ page: '2' }))
    assert.equal(first.robots.index, true)
    assert.equal(second.robots.index, true)
    assert.notEqual(first.title, second.title)
    assert.equal(second.alternates.canonical, 'https://shop.example' + path + '?page=2')
    for (const query of [{ q: 'test' }, { sort: 'name' }, { page: '-2' }, { category: 'other' }]) {
      assert.equal((await route.generateMetadata(props(query))).robots.index, false)
    }
  }
  items = []
  assert.equal((await collection.generateMetadata(props())).robots.index, false)
  await assert.rejects(collection.default(props({ page: '2' })), /missing/)
  await assert.rejects(collection.default(props({}, 'unknown')), /missing/)
  unavailable = true
  await assert.rejects(collection.default(props()), /temporarily unavailable/)
})

test('sitemap lists a populated collection once across pages and analytics groups slugs', async (t) => {
  environment(t, { SITE_URL: 'https://shop.example', SITE_INDEXABLE: 'true' })
  const routes = sourceLoader({
    '@/lib/catalog/server': { readCatalog: async (path) => ({
      items: [{ slug: path.includes('page=1&') ? 'first' : 'second', category: { slug: 'rings' }, updated_at: '2026-01-01' }],
      total: 2, page_size: 1,
    }) },
  })
  const urls = (await routes('app/sitemap.ts').default()).map(({ url }) => url)
  assert.equal(urls.filter(url => url.endsWith('/categories/rings')).length, 1)
  assert.ok(urls.includes('https://shop.example/products/second'))
  assert.equal(routes('lib/analytics/config.ts').analyticsPage('/categories/rings').path, '/categories/[slug]')
})

test('pagination renders a crawlable next link and disables previous on page one', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { collectionHref } = load('lib/catalog/collection.ts')
  const { CatalogPagination } = load('components/catalog/pagination.tsx')
  const html = renderToStaticMarkup(CatalogPagination({
    productResults: { page: 1, total: 22, page_size: 12 },
    pageHref: page => collectionHref('rings', { q: '', sort: 'newest', page: String(page) }),
  }))
  assert.match(html, /<a [^>]*href="\/categories\/rings\?page=2"[^>]*>Next<\/a>/)
  assert.match(html, /<button [^>]*disabled[^>]*>Previous<\/button>/)
})

test('product schema uses a real SKU when present and only publishes fixed offers', async () => {
  const product = { id: 'internal', images: [], pricing_type: 'fixed', display_price: { available: true, amount: '50000' } }
  const route = sourceLoader({
    'next/navigation': {}, '@/components/catalog/product-detail': {},
    '@/lib/catalog/server': { readCatalog: async () => product },
  })('app/(index)/products/[slug]/page.tsx')
  async function schema() {
    const view = await route.default({ params: Promise.resolve({ slug: 'ring' }) })
    return JSON.parse(view.props.children[0].props.dangerouslySetInnerHTML.__html)
  }
  assert.equal((await schema()).sku, undefined)
  assert.equal((await schema()).brand, undefined)
  assert.equal((await schema()).offers.price, '50000')
  product.sku = 'RNG-001'
  product.uses_gold_options = true
  assert.equal((await schema()).sku, 'RNG-001')
  assert.equal((await schema()).offers, undefined)
  product.uses_gold_options = false
  product.pricing_type = 'starting_from'
  assert.equal((await schema()).offers, undefined)
})
