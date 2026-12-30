import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const product = {
  id: 'p', slug: 'piece', name: 'Piece', category: { name: 'Gold' },
  variant_revision: 1, stock: 4, colors: ['gold', 'black'], sizes: ['s', 'm'],
  images: [{ media_id: 'a', url: 'first' }, { media_id: 'b', url: 'second' }],
  variants: [
    { id: 'one', color: 'gold', size: 's', available: true, available_stock: 1, image_ids: ['b'] },
    { id: 'two', color: 'gold', size: 'm', available: false, available_stock: 0 },
    { id: 'three', color: 'black', size: 'm', available: true, available_stock: 2 },
  ],
}

test('only available combinations can be selected and switching color clears incompatible size', () => {
  const state = { productId: 'p', size: 's', color: 'gold' }
  const load = sourceLoader({
    '@/stores/hooks/use-store-product': { useStoreProduct: () => ({ ...state, select: patch => Object.assign(state, patch) }) },
    '@/components/ui/button': { Button: 'Button' },
  })
  const { VariantOptions } = load('components/catalog/variant-options.tsx')
  const buttons = () => findAll(VariantOptions({ product }), node => node.type === 'Button')
  assert.equal(buttons()[3].props.disabled, true)
  buttons()[1].props.onClick()
  assert.equal(state.size, null)
  assert.equal(buttons()[3].props.disabled, false)
  buttons()[3].props.onClick()
  const { selectedVariant, selectionImages } = load('lib/catalog/product-selection.ts')
  const variant = selectedVariant(product, state.size, state.color)
  assert.equal(variant.id, 'three')
  assert.deepEqual(selectionImages(product, variant), product.images)
})

test('supplier availability is independent of physical stock and held pieces reduce owned capacity', () => {
  const { availableQuantity } = sourceLoader()('lib/catalog/product-selection.ts')
  const supplier = { ...product, availability_mode: 'supplier', supplier_available: true, stock: 0 }
  const option = { supplier_available: true, available_stock: 0 }
  assert.ok(availableQuantity(supplier, undefined, option) > 0)
  assert.equal(availableQuantity(supplier, undefined, { ...option, supplier_available: false }), 0)
  assert.equal(availableQuantity(product, product.variants[0]), 1)
  assert.equal(availableQuantity(product, product.variants[1]), 0)
})

test('pricing and recommendation reads include the selected identifiers and bounded limit', () => {
  const load = sourceLoader({ './use-api-read': { useApiRead: key => key } })
  const hooks = load('hooks/use-catalog-endpoint.ts')
  assert.equal(hooks.useCatalogPrice('piece', null, null, null, true, 'one'), '/api/catalog/products/piece/price?variant_id=one')
  assert.match(hooks.useCatalogPrice('piece', '9k', 'gold', 1.025), /karat=9k&gold_option_id=gold&weight_grams=1.025/)
  assert.equal(hooks.useProductRecommendations('piece'), '/api/catalog/products/piece/recommendations?limit=4')
})

test('recommendations preserve server ranking, hide empty sections and track on impression', () => {
  let rows = [], visible
  const events = []
  const load = sourceLoader({
    '@/hooks/use-catalog-endpoint': { useProductRecommendations: () => ({ data: { data: rows } }) },
    '@/hooks/use-analytics-impression': { useAnalyticsImpression: callback => { visible = callback } },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/home/product-card': { HomeProductCard: 'Card' },
    '@/lib/analytics/events': { trackEcommerce: (...args) => events.push(args) },
  })
  const { ProductRecommendations } = load('components/catalog/product-recommendations.tsx')
  assert.equal(ProductRecommendations({ slug: 'source' }), null)
  rows = ['curated', 'similar'].map(id => ({ ...product, id, display_price: { available: true, amount: 500 } }))
  const cards = findAll(ProductRecommendations({ slug: 'source' }), node => node.type === 'Card')
  assert.deepEqual(cards.map(card => card.props.product.id), ['curated', 'similar'])
  assert.equal(events.length, 0)
  visible()
  assert.equal(events[0][2], 'recommendations')
})

test('variant purchase requires an exact quote and retains variant identity and image through bag edits', async () => {
  const selection = { productId: 'p', size: 's', color: 'gold' }
  const load = sourceLoader()
  const { useCartStore } = load('stores/hooks/use-cart.ts')
  const { cartLines, matchingLine } = load('lib/commerce/cart.ts')
  const writes = []
  let mismatch = true
  const ui = sourceLoader({
    react: { useState: () => [1, () => {}] },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    './wishlist-button': { WishlistButton: 'Wishlist' },
    '@/stores/hooks/use-store-product': { useStoreProduct: () => selection },
    '@/stores/hooks/use-cart': { useCart: () => ({ ...useCartStore.getState(), isHydrated: true }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    '@/lib/analytics/events': { trackEcommerce: () => {} },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (method, url, body) => {
      writes.push(body.items[0])
      return { data: { items: [{ ...body.items[0], variant_id: mismatch ? 'wrong' : 'one', unit_price: '100' }] } }
    } }) },
  })
  const { ProductPurchaseControls } = ui('components/catalog/product-purchase-controls.tsx')
  const button = pending => findAll(ProductPurchaseControls({
    product, price: { available: true, amount: 100 }, pricePending: pending,
  }), node => node.type === 'Button')[0]
  assert.equal(button(true).props.disabled, true)
  button(false).props.onClick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(useCartStore.getState().items.length, 0)
  mismatch = false
  button(false).props.onClick()
  await new Promise(resolve => setImmediate(resolve))
  const { items, removeItem } = useCartStore.getState()
  assert.equal(writes[0].variant_id, 'one')
  assert.equal(items[0].product.imageSrc, 'second')
  assert.deepEqual(cartLines(items), [writes[0]])
  assert.equal(matchingLine(items[0], { ...writes[0], variant_id: 'two' }), false)
  removeItem('p', 's', 'gold', undefined, undefined, undefined, 'one')
  assert.equal(useCartStore.getState().items.length, 0)
})
