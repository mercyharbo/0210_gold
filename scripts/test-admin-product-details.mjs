import { createElement } from 'react'
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { copyProduct } from './helpers/catalog-copy-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const time = '2026-12-01T09:15:00Z'
const price = { amount: 125000, available: true }
const product = {
  ...copyProduct, sku: '0210-RG-0001', created_at: time, updated_at: time, display_price: price,
  related_products: [], storefront_visible: true, available_stock: 6, availability_mode: 'owned_stock',
}
const access = { data: { data: { role: 'admin', permissions: ['products.view'] } } }
const read = { data: { data: product } }
const keys = []
const wrap = ({ children }) => children
const stubs = {
  'next/link': { default: ({ href, children }) => createElement('a', { href }, children) },
  'next/image': { default: 'img' },
  '@/components/ui/api-feedback': { ApiFeedback: ({ message }) => message },
  '@/components/ui/button': { Button: wrap },
  '@/components/ui/card': { Card: wrap, CardHeader: wrap, CardContent: wrap, CardTitle: wrap },
  '@/components/ui/status-badge': { StatusBadge: ({ status }) => status },
  '@/components/ui/dialog': { Dialog: wrap, DialogContent: wrap, DialogTitle: wrap, DialogTrigger: wrap },
  '@/components/ui/skeleton': { Skeleton: () => null },
  '../copy-sku': { CopySku: () => null },
  '@/hooks/use-admin-endpoint': {
    useAdminProduct: (id) => { keys.push(id); return read },
    useAdminAccess: () => access,
  },
}

const load = sourceLoader(stubs)
const { ProductDetails } = load('components/admin/products/product-details.tsx')
function render(changes = {}) {
  read.data.data = { ...product, ...changes }
  return renderToStaticMarkup(ProductDetails({ id: product.id }))
}

test('view permissions, invalid data, errors and edit access are enforced separately', () => {
  access.data.data.permissions = []
  assert.match(render(), /do not have access/)
  assert.equal(keys.at(-1), null)
  access.data.data.permissions = ['products.view']
  assert.doesNotMatch(render(), /Edit product/)
  assert.equal(keys.at(-1), product.id)
  access.data.data.permissions.push('products.edit')
  assert.match(render(), /Edit product/)
  read.isValidating = true
  assert.doesNotMatch(render(), /Edit product/)
  read.isValidating = false
  read.error = { message: 'Could not refresh.' }
  assert.equal(render(), 'Could not refresh.')
  delete read.error
  assert.match(render({ id: 'other' }), /information is unavailable/)
  assert.match(render(), /View on storefront/)
  assert.doesNotMatch(render({ storefront_visible: false }), /View on storefront/)
})

test('gold review displays server prices, exact and shared ranges and supplier availability', () => {
  const html = render()
  assert.match(html, /From ₦125,000/)
  assert.match(html, /18K · 1–20 g/)
  assert.match(html, /Available: 6/)
  const supplier = render({
    stock: 0, supplier_available: true, availability_mode: 'supplier', available_stock: null,
    gold_options: [{ ...product.gold_options[0], weight_grams: '2.125', max_weight_grams: null, supplier_available: true, stock: 0 }],
  })
  assert.match(supplier, /18K · 2.125 g/)
  assert.match(supplier, /Supplier available/)
  assert.doesNotMatch(supplier, /Available pieces|Available: 0|Sold out/)
  assert.match(render({ display_price: { amount: null, available: false, reason: 'GOLD_RATE_UNAVAILABLE' } }), /required gold rate/)
})

test('variant and related records retain prices, stock, image links and saved ordering', () => {
  const fixed = { is_gold_karat_priced: false, gold_options: [], uses_gold_options: false, pricing_type: 'fixed', price: '500.50' }
  assert.match(render(fixed), /₦500.50/)
  const related = { display_price: price, pricing_type: 'fixed', status: 'draft', image: product.images[0] }
  const html = render({
    ...fixed,
    variants: [{ id: 'v', sku: '0210-TS-0001-01', image_ids: [product.images[0].media_id],
      size: 's', price: '9000', stock: 3, available_stock: 2, available: true }],
    related_products: [{ ...related, id: 'b', name: 'Second' }, { ...related, id: 'a', name: 'First' }],
  })
  assert.match(html, /0210-TS-0001-01.*ring.webp.*₦9,000.00.*Available: 2/s)
  assert.match(html, /admin\/products\/b.*Second.*draft.*admin\/products\/a.*First/s)
  assert.doesNotMatch(html, /Configured price/)
})

test('inactive admin guide, verified text and product content stay separate', () => {
  const html = render({
    images: [], material: 'Gold', width_mm: '2.500', key_highlights: ['Highlight'],
    extended_description_markdown: '**Extended**', note: 'Note text', details: ['Legacy details'],
    authenticity_information: 'Specific <facts>',
    authenticity_guide: { id: 'g', kind: 'authenticity', title: 'Guidance', is_active: false, content_markdown: 'Shared copy' },
  })
  for (const value of ['No images added', 'Highlight', 'Extended', '2.5 mm', 'Legacy details', 'Note text',
    'Specific &lt;facts&gt;', 'Guidance', 'inactive', 'Shared copy']) assert.ok(html.includes(value), value)
})

test('gallery wraps in both directions and thumbnail selection changes the main image', () => {
  let index = 0
  const gallery = sourceLoader({ ...stubs, react: { useState: () => [index, (value) => { index = value }] } })
  const { ProductGallery } = gallery('components/admin/products/details/product-gallery.tsx')
  const images = [...product.images, { media_id: 'side', url: 'side.webp', alt: 'Side' }]
  const view = () => ProductGallery({ product: { ...product, images } })
  const click = (label) => findAll(view(), (node) => node.props?.['aria-label'] === label)[0].props.onClick()
  click('Previous image')
  assert.equal(index, 1)
  click('Next image')
  assert.equal(index, 0)
  click('Show image 2')
  assert.equal(findAll(view(), (node) => node.type === 'img')[0].props.src, 'side.webp')
})
