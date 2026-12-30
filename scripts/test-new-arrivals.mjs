import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

function arrivals(product, refreshed) {
  let serverKey
  const results = (item) => ({ items: [item], page: 1, page_size: 24, total: 1 })
  const load = sourceLoader({
    'server-only': {},
    'next/navigation': { useRouter: () => ({}), unstable_rethrow() {} },
    'next/image': { default: ({ src, alt }) => createElement('img', { src, alt }) },
    './server': {
      readCatalog: async (path) => {
        if (path === 'categories') return []
        serverKey = path
        return results(product)
      },
    },
    './site-url': { isSiteIndexable: () => true, getCanonicalSiteUrl: () => 'https://example.org' },
    '@/hooks/use-catalog-endpoint': {
      useCatalogProducts: (query) => {
        assert.equal('products?' + query, serverKey)
        return refreshed ? { data: { data: results(refreshed) } } : {}
      },
    },
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/api-feedback': { ApiFeedback: () => null },
    '@/components/ui/button': { Button: 'button' },
    '@/hooks/use-account-endpoint': { useAccountWishlist: () => ({}) },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
    '@/stores/hooks/use-store-catalog': { useStoreCatalog: () => ({}) },
    '@/hooks/use-analytics-impression': { useAnalyticsImpression: () => null },
    '@/lib/analytics/events': { trackEcommerce: () => assert.fail('No events during server rendering') },
    './products-loading': {},
    './sort': { CatalogSort: () => null },
    './filters': { CatalogFilters: () => null },
    './pagination': { CatalogPagination: () => null },
    swr: { useSWRConfig: () => ({}) },
  })
  return load('app/(index)/new-arrivals/page.tsx')
}

const piece = {
  id: 'fixture', slug: 'fixture', name: 'Fixture', images: [],
  in_stock: true, availability_mode: 'supplier', pricing_type: 'starting_from',
  display_price: { available: true, amount: 125000, currency: 'NGN' },
  is_gold_karat_priced: true, gold_karats: ['18k', '22k'],
}

test('new arrivals default to newest and show server prices and karats', async () => {
  const route = arrivals(piece)
  const props = { searchParams: Promise.resolve({}) }
  const page = await route.default(props)
  assert.equal(page.props.query.sort, 'newest')
  assert.equal(page.props.catalogPath, '/new-arrivals')
  const html = renderToStaticMarkup(page)
  assert.match(html, /From ₦125,000/)
  assert.match(html, /18K · 22K/)
  assert.match(html, /Available to order/)
  assert.equal((await route.generateMetadata(props)).robots.index, true)
})

test('updated results replace stale prices and respect selected variant images and availability', async () => {
  const route = arrivals(piece, {
    ...piece, display_price: { ...piece.display_price, amount: 145000 },
    images: [{ media_id: 'a', url: '/original.jpg' }, { media_id: 'b', url: '/selected.jpg' }],
    is_gold_karat_priced: false, gold_karats: [],
    variants: [{ size: '7.5', color: 'gold', image_ids: ['b'], available: false }],
  })
  const props = { searchParams: Promise.resolve({ size: '7.5', color: 'gold', min_price: '10000' }) }
  const html = renderToStaticMarkup(await route.default(props))
  assert.match(html, /From ₦145,000/)
  assert.match(html, /Selection unavailable/)
  assert.match(html, /selected.jpg/)
  assert.doesNotMatch(html, /original.jpg|125,000/)
  const metadata = await route.generateMetadata(props)
  assert.equal(metadata.robots.index, false)
  assert.equal(metadata.alternates.canonical, 'https://example.org/new-arrivals')
})
