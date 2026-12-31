import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const FIRST = '00000000-0000-4000-8000-000000000002'
const SECOND = '00000000-0000-4000-8000-000000000003'
const product = { id: 'product', slug: 'bracelet', name: 'Bracelet', category: { name: 'Gold' }, images: [], stock: 4,
  sizes: [], colors: [], gold_karats: ['18k', '22k'], is_gold_karat_priced: true, uses_gold_options: true,
  gold_options: [{ id: FIRST, karat: '18k', weight_grams: '2.000', stock: 3, available_stock: 3 },
    { id: SECOND, karat: '22k', weight_grams: '3.500', stock: 1, available_stock: 1 }] }

test('bag identity, edits, purchase removal and persisted values distinguish weights', () => {
  const load = sourceLoader(), { useCartStore } = load('stores/hooks/use-cart.ts')
  const { cartProductSnapshot, cartLines } = load('lib/commerce/cart.ts')
  const snapshot = cartProductSnapshot(product)
  const state = useCartStore.getState()
  state.clearCart()
  state.addItem(snapshot, 3, undefined, undefined, '18k', FIRST, '2.000')
  state.addItem(snapshot, 1, undefined, undefined, '18k', SECOND, '3.500')
  state.updateQuantity(product.id, 2, undefined, undefined, '18k', FIRST)
  assert.deepEqual(useCartStore.getState().items.map((item) => item.quantity), [2, 1])
  const lines = cartLines(useCartStore.getState().items)
  assert.equal(lines[0].gold_option_id, FIRST)
  assert.equal('weight_grams' in lines[0], false)
  assert.equal('price' in lines[0], false)
  state.removePurchasedItems('gold-purchase', [{ ...lines[0], quantity: 1 }])
  assert.deepEqual(useCartStore.getState().items.map((item) => item.quantity), [1, 1])
  state.removeItem(product.id, undefined, undefined, '18k', SECOND)
  assert.equal(useCartStore.getState().items.length, 1)
  assert.equal(useCartStore.getState().items[0].selectedWeight, '2.000')
  assert.equal(useCartStore.getState().items[0].selectedGoldOptionId, FIRST)
})

test('admin validates exact weights and duplicate combinations without applying price arithmetic', () => {
  const { productFormSchema, productFormValues, productPayload } = sourceLoader()('lib/validations/admin-product.ts')
  const values = { ...productFormValues(), name: 'Bracelet', slug: 'bracelet', description: 'Bracelet', category_id: 'category',
    uses_gold_options: true, is_gold_karat_priced: true, weight_setup: 'exact', gold_options: [{ karat: '18k', weight_grams: '2.125', stock: 3 }] }
  assert.equal(productFormSchema.safeParse(values).success, true)
  const payload = productPayload(values)
  assert.equal(payload.gold_options[0].weight_grams, '2.125')
  assert.deepEqual(payload.gold_karats, ['18k'])
  assert.equal(payload.price, null)
  const savedValues = productFormValues(product)
  assert.equal(savedValues.gold_options[0].expected_stock, 3)
  savedValues.gold_options[0].stock = 2
  assert.equal(productPayload(savedValues).gold_options[0].expected_stock, 3)
  assert.equal(productFormSchema.safeParse({ ...values, gold_options: values.gold_options.concat(values.gold_options) }).success, false)
  assert.equal(productFormSchema.safeParse({ ...values, gold_options: [{ karat: '18k', weight_grams: '2.1234', stock: 1 }] }).success, false)
})

test('price hook keys selected combinations separately and supplier-rate reads are admin-only', () => {
  const reads = []
  const load = sourceLoader({ './use-api-read': { useApiRead: (key) => reads.push(key) } })
  const { useCatalogPrice } = load('hooks/use-catalog-endpoint.ts')
  useCatalogPrice('bracelet', '18k', FIRST)
  assert.equal(reads.at(-1), `/api/catalog/products/bracelet/price?karat=18k&gold_option_id=${FIRST}`)
  load('hooks/use-admin-endpoint.ts').useAdminGoldRates()
  assert.equal(reads.at(-1), '/api/admin/gold-rates')
})

test('changing carat clears selected weight and sold-out weights are disabled', () => {
  const selection = { productId: product.id, karat: '18k', size: null, color: null, goldOptionId: FIRST }
  const load = sourceLoader({
    '@/stores/hooks/use-store-product': { useStoreProduct: () => ({ ...selection, select: (values) => Object.assign(selection, values) }) },
    '@/components/ui/button': { Button: 'Button' },
    './product-weight-range': { ProductWeightRange: 'ProductWeightRange' },
  })
  const { ProductOptions } = load('components/catalog/product-options.tsx')
  const tree = ProductOptions({ product })
  const karat = findAll(tree, (node) => node.type === 'Button' && node.key === '22k')[0]
  assert.equal(karat.props.children[0], '22K')
  karat.props.onClick()
  assert.equal(selection.karat, '22k')
  assert.equal(selection.goldOptionId, null)
  const soldOut = ProductOptions({ product: { ...product, gold_options: [{ ...product.gold_options[1], available_stock: 0 }] } })
  assert.equal(findAll(soldOut, (node) => node.type === 'Button' && node.key === SECOND)[0].props.disabled, true)
})

test('gold purchase waits for a valid combination, sends its ID, and uses quoted analytics amounts', async () => {
  const writes = [], additions = [], events = []
  const selection = { productId: product.id, karat: '18k', goldOptionId: null }
  const load = sourceLoader({
    react: { useState: () => [1, () => {}] },
    '@/components/ui/button': { Button: 'Button' }, '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' }, './wishlist-button': { WishlistButton: 'Wishlist' },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      writes.push(args)
      return { data: { items: [{ product_id: product.id, karat: '18k', gold_option_id: FIRST, weight_grams: '2.000', quantity: 1,
        name: 'Bracelet', size: null, color: null, unit_price: '280000.00' }] } }
    } }) },
    '@/stores/hooks/use-cart': { useCart: () => ({ items: [], isHydrated: true, addItem: (...args) => additions.push(args) }) },
    '@/stores/hooks/use-store-product': { useStoreProduct: () => selection },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    '@/lib/analytics/events': { trackEcommerce: (...args) => events.push(args) },
  })
  const { ProductPurchaseControls } = load('components/catalog/product-purchase-controls.tsx')
  const render = () => ProductPurchaseControls({ product, pricePending: false, price: { amount: 280000, available: true } })
  assert.equal(findAll(render(), (node) => node.type === 'Button')[0].props.disabled, true)
  selection.goldOptionId = FIRST
  await findAll(render(), (node) => node.type === 'Button')[0].props.onClick()
  await new Promise(setImmediate)
  assert.equal(writes[0][2].items[0].gold_option_id, FIRST)
  assert.equal(additions[0][5], FIRST)
  assert.equal(events[0][1][0].price, 280000)
  assert.match(events[0][1][0].item_variant, /2.000 g/)
})
