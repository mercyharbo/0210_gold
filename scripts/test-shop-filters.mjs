import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { parseShopQuery, browseHref, activeBrowseFilters, clearBrowseFilters } = load('lib/catalog/browse-query.ts')
const { shopCardSelection } = load('lib/catalog/shop-card-selection.ts')

test('shop filters survive pagination even without a search or category', () => {
  const filters = {
    min_price: '0', max_price: '500000', size: '7.5', color: 'gold', gold_karat: '22k', in_stock: 'true',
  }
  const query = parseShopQuery(filters)
  const url = new URL(browseHref('/shop', { ...query, page: '3' }), 'https://example.invalid')
  assert.deepEqual(parseShopQuery(Object.fromEntries(url.searchParams)), { ...query, page: '3' })
  assert.equal(activeBrowseFilters(query), 6)
  assert.equal(browseHref('/shop', clearBrowseFilters(query)), '/shop')
  for (const sort of ['oldest', 'name_desc', 'price_desc', 'name', 'price_asc', 'newest']) {
    assert.equal(clearBrowseFilters(parseShopQuery({ ...filters, sort })).sort, sort)
  }
})

test('invalid, repeated and admin-only values do not reach the public API', () => {
  const defaults = parseShopQuery({})
  assert.deepEqual(parseShopQuery({
    min_price: '100', max_price: '99', size: '7.3', color: ['gold'], gold_karat: '25k',
    in_stock: 'yes', sort: 'stock_desc', page: '99999999999999999999', status: 'draft',
  }), defaults)
  assert.deepEqual(parseShopQuery({ min_price: '-5', max_price: '1e12' }), defaults)
  assert.equal(parseShopQuery({ size: 'one size', gold_karat: '1k' }).gold_karat, '1k')
})

test('a size and colour must be available together and use the matching gallery', () => {
  const product = {
    images: [{ media_id: 'a' }, { media_id: 'b' }],
    variants: [
      { size: 's', color: 'gold', available: false },
      { size: 's', color: 'black', available: true, image_ids: ['b', 'a'] },
      { size: 'm', color: 'gold', available: true },
    ],
  }
  assert.equal(shopCardSelection(product, {}).description, '3 options')
  assert.equal(shopCardSelection(product, { size: 's', color: 'gold' }).unavailable, true)
  const matching = shopCardSelection(product, { size: 's', color: 'black' })
  assert.equal(matching.description, 'Size S · Black')
  assert.equal(matching.unavailable, false)
  assert.deepEqual(matching.images.map((image) => image.media_id), ['b', 'a'])
  assert.equal(product.images[0].media_id, 'a')
})

test('karat availability distinguishes supplier options from remaining owned pieces', () => {
  const product = {
    is_gold_karat_priced: true, uses_gold_options: true, gold_karats: ['18k', '22k'],
    gold_options: [
      { karat: '18k', available_stock: 1 },
      { karat: '22k', available_stock: 0, supplier_available: true },
    ],
  }
  assert.equal(shopCardSelection(product, {}).description, '18K · 22K')
  assert.equal(shopCardSelection(product, { gold_karat: '22k' }).unavailable, true)
  product.availability_mode = 'supplier'
  assert.equal(shopCardSelection(product, { gold_karat: '22k' }).unavailable, false)
})
