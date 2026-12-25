import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  '@/components/storefront/navigation-link': {
    __esModule: true,
    default: ({ href, children, ...props }) => ({
      $$typeof: Symbol.for('react.transitional.element'),
      type: 'a',
      key: null,
      props: { href, ...props, children },
    }),
  },
})

const info = load('lib/catalog/product-information.ts')

function baseProduct(overrides = {}) {
  return {
    id: 'prod-1',
    name: 'Example gold necklace',
    slug: 'example-gold-necklace',
    category_id: 'cat-1',
    category: { name: 'Necklaces', slug: 'necklaces' },
    pricing_type: 'fixed',
    price: '50000',
    stock: 2,
    status: 'active',
    description: 'Legacy description text.',
    short_description: '',
    extended_description_markdown: '',
    key_highlights: [],
    material: null,
    length_mm: null,
    width_mm: null,
    height_mm: null,
    gold_weight_grams: null,
    authenticity_information: null,
    care_guide: null,
    size_guide: null,
    details: [],
    note: null,
    sku: null,
    images: [],
    making_charge: '0',
    is_gold_karat_priced: false,
    uses_gold_options: false,
    retail_addition_fixed: '0',
    retail_addition_per_gram: '0',
    retail_addition_percent: '0',
    show_gold_breakdown: false,
    product_type: 'jewellery',
    availability_mode: 'owned_stock',
    supplier_available: false,
    variant_revision: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    display_price: { amount: 50000, currency: 'NGN', available: true },
    ...overrides,
  }
}

test('productSummary prefers short_description, falls back to description, and hides when empty', () => {
  assert.equal(
    info.productSummary({ short_description: '  Brief intro.  ', description: 'Legacy.' }),
    'Brief intro.',
  )
  assert.equal(
    info.productSummary({ short_description: '   ', description: '  Legacy.  ' }),
    'Legacy.',
  )
  assert.equal(
    info.productSummary({ short_description: '', description: '   ' }),
    '',
  )
})

test('productHighlights preserves order and removes empty or whitespace entries', () => {
  assert.deepEqual(
    info.productHighlights(['  Polished finish ', '', '   ', 'Classic chain', 'Adjustable']),
    ['Polished finish', 'Classic chain', 'Adjustable'],
  )
  assert.deepEqual(info.productHighlights([]), [])
  assert.deepEqual(info.productHighlights(null), [])
})

test('formatMeasurement trims trailing zeros, keeps precision, and rejects invalid values', () => {
  assert.equal(info.formatMeasurement('450.000', 'mm'), '450 mm')
  assert.equal(info.formatMeasurement('2.50', 'mm'), '2.5 mm')
  assert.equal(info.formatMeasurement('5.505', 'g'), '5.505 g')
  assert.equal(info.formatMeasurement('0012.30', 'mm'), '12.3 mm')
  assert.equal(info.formatMeasurement(7.5, 'g'), '7.5 g')

  for (const invalid of [null, undefined, '', '   ', '0', '0.00', '-5', 'abc', NaN, -1]) {
    assert.equal(info.formatMeasurement(invalid, 'mm'), null)
  }
})

test('productSpecifications omits missing or invalid fields and keeps exact order', () => {
  const product = baseProduct({
    sku: ' 0210-NC-0001 ',
    material: 'Gold',
    gold_weight_grams: '5.50',
    length_mm: '450.000',
    width_mm: '2.5',
    height_mm: '0',
  })

  assert.deepEqual(info.productSpecifications(product), [
    { label: 'Product code', value: '0210-NC-0001' },
    { label: 'Material', value: 'Gold' },
    { label: 'Weight', value: '5.5 g' },
    { label: 'Length', value: '450 mm' },
    { label: 'Width', value: '2.5 mm' },
  ])
  assert.deepEqual(info.productSpecifications(baseProduct()), [])
})

test('activeProductGuide accepts only active non-empty guides of matching kind', () => {
  const careGuide = {
    id: 'g-1',
    kind: 'care',
    title: 'Gold care',
    content_markdown: 'Use a soft cloth.',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }

  assert.equal(info.activeProductGuide(careGuide, 'care'), careGuide)
  assert.equal(info.activeProductGuide(careGuide, 'sizing'), null)
  assert.equal(info.activeProductGuide({ ...careGuide, is_active: false }, 'care'), null)
  assert.equal(info.activeProductGuide({ ...careGuide, content_markdown: '   ' }, 'care'), null)
  assert.equal(info.activeProductGuide(null, 'care'), null)
})

test('product highlights and specifications render semantically and hide when empty', () => {
  const { ProductHighlights } = load('components/catalog/product-highlights.tsx')
  const { ProductSpecifications } = load('components/catalog/product-specifications.tsx')

  assert.equal(renderToStaticMarkup(ProductHighlights({ highlights: ['  ', ''] })), '')
  const highlightsHtml = renderToStaticMarkup(
    ProductHighlights({ highlights: ['Polished finish', 'Adjustable fastening'] }),
  )
  assert.match(highlightsHtml, /Key highlights/)
  assert.match(highlightsHtml, /<ul[^>]*>.*Polished finish.*Adjustable fastening.*<\/ul>/)

  assert.equal(renderToStaticMarkup(ProductSpecifications({ product: baseProduct() })), '')
  const specsHtml = renderToStaticMarkup(
    ProductSpecifications({
      product: baseProduct({
        sku: '0210-NC-0001',
        material: 'Gold',
        length_mm: '450.00',
        details: ['Legacy detail'],
        note: 'Owner note',
      }),
    }),
  )
  assert.match(specsHtml, /Product code/)
  assert.match(specsHtml, /0210-NC-0001/)
  assert.match(specsHtml, /450 mm/)
  assert.match(specsHtml, /Legacy detail/)
  assert.match(specsHtml, /Owner note/)
  assert.doesNotMatch(specsHtml, /N\/A|null|undefined/)
})

test('product metadata and JSON-LD prefer short_description and never leak extended Markdown', async () => {
  const product = baseProduct({
    short_description: 'Brief plain intro.',
    description: 'Legacy fallback description.',
    extended_description_markdown: '## Secret Heading\n\nLong markdown body.',
    sku: '0210-NC-0001',
  })
  const route = sourceLoader({
    'next/navigation': {},
    '@/components/catalog/product-detail': {},
    '@/lib/catalog/server': { readCatalog: async () => product },
  })('app/(index)/products/[slug]/page.tsx')

  const props = { params: Promise.resolve({ slug: 'example-gold-necklace' }) }
  const metadata = await route.generateMetadata(props)
  assert.equal(metadata.description, 'Brief plain intro.')
  assert.equal(metadata.openGraph.description, 'Brief plain intro.')

  const view = await route.default(props)
  const schema = JSON.parse(view.props.children[0].props.dangerouslySetInnerHTML.__html)
  assert.equal(schema.description, 'Brief plain intro.')
  assert.equal(schema.sku, '0210-NC-0001')

  product.short_description = '   '
  const fallbackMetadata = await route.generateMetadata(props)
  assert.equal(fallbackMetadata.description, 'Legacy fallback description.')
})

test('sanitizeMarkdownUrl and MarkdownContent block raw HTML, scripts, images and unsafe links', async () => {
  const { MarkdownContent, sanitizeMarkdownUrl } = load('components/shared/markdown-content.tsx')

  assert.equal(sanitizeMarkdownUrl('https://example.com/guide'), 'https://example.com/guide')
  assert.equal(sanitizeMarkdownUrl('http://example.com'), 'http://example.com')
  assert.equal(sanitizeMarkdownUrl('mailto:help@example.com'), 'mailto:help@example.com')
  assert.equal(sanitizeMarkdownUrl('tel:+2348000000000'), 'tel:+2348000000000')
  assert.equal(sanitizeMarkdownUrl('/faq'), '/faq')
  assert.equal(sanitizeMarkdownUrl('#sizing'), '#sizing')

  for (const unsafe of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example/steal',
    '   ',
  ]) {
    assert.equal(sanitizeMarkdownUrl(unsafe), '', unsafe)
  }

  const malicious = [
    '# Heading',
    '',
    'Paragraph with **bold** and *italic*.',
    '',
    '<script>alert(1)</script>',
    '<div onclick="alert(1)">bad</div>',
    '![evil](https://evil.example/pixel.png)',
    '',
    '[Bad JS](javascript:alert(1))',
    '[Bad Data](data:text/html,hi)',
    '[Safe Ext](https://example.com/info)',
    '',
    '| Size | Length (mm) |',
    '| --- | --- |',
    '| S | 420 |',
  ].join('\n')

  const html = renderToStaticMarkup(MarkdownContent({ content: malicious }))
  assert.doesNotMatch(html, /<h1/i)
  assert.doesNotMatch(html, /<script/i)
  assert.doesNotMatch(html, /onclick=/i)
  assert.doesNotMatch(html, /<img/i)
  assert.doesNotMatch(html, /javascript:/i)
  assert.doesNotMatch(html, /data:text\/html/i)
  assert.match(html, /<h3[^>]*>Heading<\/h3>/)
  assert.match(html, /<strong[^>]*>bold<\/strong>/)
  assert.match(html, /<em[^>]*>italic<\/em>/)
  assert.match(html, /target="_blank"/)
  assert.match(html, /rel="noopener noreferrer nofollow"/)
  assert.match(html, /overflow-x-auto/)
  assert.match(html, /<table/)
})
