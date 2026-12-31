import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

const { ProductCardOffer } = sourceLoader()('components/home/product-card-offer.tsx')
const price = { currency: 'NGN', available: true, amount: 125000 }

function render(fields) {
  const product = {
    availability_mode: 'owned_stock',
    stock: 1,
    in_stock: true,
    display_price: price,
    pricing_type: 'fixed',
    ...fields,
  }

  return renderToStaticMarkup(createElement(ProductCardOffer, { product }))
}

test('cards respect the server flag even with held or supplier-only stock', () => {
  assert.match(render({}), /In stock/)
  assert.match(render({ in_stock: false }), /Out of stock/)
  assert.match(render({ in_stock: undefined }), /Check availability/)
  const supplier = { availability_mode: 'supplier', stock: 0 }
  assert.match(render(supplier), /Available to order/)
  assert.match(render({ ...supplier, in_stock: false }), /Currently unavailable/)
})

test('fixed and starting prices show the exact supplied whole NGN total', () => {
  assert.match(render({}), /₦125,000/)
  assert.doesNotMatch(render({}), /From/)
  assert.match(render({ pricing_type: 'starting_from' }), /From ₦125,000/)
})

test('an unusable price never advertises a purchase or a zero total', () => {
  for (const invalid of [{ amount: 0 }, { amount: null }, { available: false }, { currency: 'USD' }]) {
    const html = render({ display_price: { ...price, ...invalid } })
    assert.match(html, /Price currently unavailable/)
    assert.doesNotMatch(html, /₦|In stock|Available to order/)
  }

  const sold = render({ in_stock: false, display_price: { ...price, available: false } })
  assert.match(sold, /Out of stock/)
  assert.doesNotMatch(sold, /Price currently unavailable/)
})

test('wishlist cards retain their own availability contract', () => {
  assert.match(render({ product_id: 'saved', available: false }), /Currently unavailable/)
  assert.match(render({ product_id: 'saved', available: true }), /In stock/)
  const supplier = render({ product_id: 'saved', available: true, availability_mode: 'supplier',
    available_variants: 2, starting_from: true })
  assert.match(supplier, /Available to order/)
  assert.match(supplier, /From ₦125,000/)
  assert.match(supplier, /2 variants available/)
})
