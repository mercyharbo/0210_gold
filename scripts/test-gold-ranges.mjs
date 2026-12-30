import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const OPTION = '00000000-0000-4000-8000-000000000001'
const product = { id: 'product', name: 'Bracelet', slug: 'bracelet', stock: 3, category: { name: 'Gold' }, images: [],
  uses_gold_options: true, is_gold_karat_priced: true, sizes: [], colors: [], gold_karats: ['18k'],
  gold_options: [{ id: OPTION, karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 3, available_stock: 3 }] }

test('range conversion resets shared stock, preserves a one-gram identity and validates one row per carat', () => {
  const { productFormValues, productFormSchema, productPayload, rangeFormOptions } = sourceLoader()('lib/validations/admin-product.ts')
  const rows = rangeFormOptions([{ id: OPTION, karat: '18k', weight_grams: '1', stock: 3, expected_stock: 3 },
    { karat: '18k', weight_grams: '5', stock: 10 }])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].stock, 0)
  assert.equal(rows[0].id, OPTION)
  assert.equal(rows[0].expected_stock, 3)
  const values = { ...productFormValues(), name: 'Bracelet', slug: 'bracelet', category_id: 'category', description: 'Saved',
    is_gold_karat_priced: true, uses_gold_options: true,
    gold_options: [{ karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 3 }] }
  assert.equal(productFormSchema.safeParse(values).success, true)
  assert.equal(productFormSchema.safeParse({ ...values, gold_options: values.gold_options.concat(values.gold_options) }).success, false)
  assert.equal(productFormSchema.safeParse({ ...values, gold_options: [{ ...values.gold_options[0], max_weight_grams: 1.5 }] }).success, false)
  const payload = productPayload(values)
  assert.equal(payload.gold_options[0].max_weight_grams, 20)
  assert.equal('weight_setup' in payload, false)
  assert.equal(productFormValues(product).weight_setup, 'range')
  assert.equal(productFormValues({ ...product, gold_options: [{ ...product.gold_options[0], max_weight_grams: null }] }).weight_setup, 'exact')
})

test('cart distinguishes weights within one pool and removes only purchased quantities once', () => {
  const load = sourceLoader(), { useCartStore } = load('stores/hooks/use-cart.ts')
  const { cartLines, cartProductSnapshot, matchingLine, validCartItem } = load('lib/commerce/cart.ts')
  const cart = useCartStore.getState(), snapshot = cartProductSnapshot(product)
  cart.clearCart()
  cart.addItem(snapshot, 2, undefined, undefined, '18k', OPTION, '5', 5)
  cart.addItem(snapshot, 1, undefined, undefined, '18k', OPTION, '20', 20)
  const lines = cartLines(useCartStore.getState().items)
  assert.deepEqual(lines.map((line) => line.weight_grams), [5, 20])
  assert.equal(lines.some((line) => 'price' in line), false)
  cart.updateQuantity(product.id, 3, undefined, undefined, '18k', OPTION, 5)
  cart.removePurchasedItems('paid-range', [{ ...lines[0], weight_grams: '5', quantity: 1 }])
  cart.removePurchasedItems('paid-range', [{ ...lines[0], weight_grams: '5', quantity: 1 }])
  assert.deepEqual(useCartStore.getState().items.map((item) => item.quantity), [2, 1])
  cart.removeItem(product.id, undefined, undefined, '18k', OPTION, 20)
  assert.equal(useCartStore.getState().items.length, 1)
  const exact = { ...useCartStore.getState().items[0], selectedRangeWeight: undefined }
  assert.equal(matchingLine(exact, lines[0]), false)
  assert.equal(matchingLine({ ...exact, selectedWeight: '1.000' }, { ...lines[0], weight_grams: '5' }), false)
  assert.equal(validCartItem({ ...exact, selectedRangeWeight: 1.5 }), true)
  const { checkoutDraft } = load('lib/commerce/checkout.ts')
  assert.notEqual(checkoutDraft([{ ...exact, selectedRangeWeight: 5 }]).cartSignature,
    checkoutDraft([{ ...exact, selectedRangeWeight: 6 }]).cartSignature)
})

test('weight control steps within bounds, permits typing and reports invalid gram values', () => {
  const selection = { weight: '1' }
  const load = sourceLoader({
    '@/stores/hooks/use-store-product': { useStoreProduct: () => ({ ...selection, select: (values) => Object.assign(selection, values) }) },
    '@/components/ui/button': { Button: 'Button' }, '@/components/ui/input': { Input: 'Input' },
  })
  const { ProductWeightRange } = load('components/catalog/product-weight-range.tsx')
  const render = (unavailable = false) => ProductWeightRange({ maximum: 20, unavailable })
  let buttons = findAll(render(), (node) => node.type === 'Button')
  assert.equal(buttons[0].props.disabled, true)
  buttons[1].props.onClick()
  assert.equal(selection.weight, '2')
  const input = findAll(render(), (node) => node.type === 'Input')[0]
  assert.equal(input.props.step, 0.001)
  input.props.onChange({ target: { value: '20' } })
  buttons = findAll(render(), (node) => node.type === 'Button')
  assert.equal(buttons[1].props.disabled, true)
  for (const invalid of ['', '0', '21', '1.5555']) {
    selection.weight = invalid
    assert.equal(findAll(render(), (node) => node.type === 'Input')[0].props['aria-invalid'], true)
  }
  selection.weight = '1'
  assert.equal(findAll(render(true), (node) => node.type === 'Input')[0].props.disabled, true)
})

test('carat selection chooses its range and resets weight; price keys include grams and invalid input is conditional', () => {
  const selection = { productId: product.id, karat: null, weight: '15', goldOptionId: null }, reads = []
  const load = sourceLoader({
    '@/stores/hooks/use-store-product': { useStoreProduct: () => ({ ...selection, select: (values) => Object.assign(selection, values) }) },
    '@/components/ui/button': { Button: 'Button' }, './product-weight-range': { ProductWeightRange: 'Range' },
    './use-api-read': { useApiRead: (key) => reads.push(key) },
  })
  const { ProductOptions } = load('components/catalog/product-options.tsx')
  findAll(ProductOptions({ product }), (node) => node.type === 'Button')[0].props.onClick()
  assert.equal(selection.goldOptionId, OPTION)
  assert.equal(selection.weight, '1')
  const range = findAll(ProductOptions({ product }), (node) => node.type === 'Range')[0]
  assert.equal(range.props.maximum, 20)
  const { useCatalogPrice } = load('hooks/use-catalog-endpoint.ts')
  useCatalogPrice('bracelet', '18k', OPTION, 5)
  useCatalogPrice('bracelet', '18k', OPTION, 20)
  useCatalogPrice('bracelet', '18k', OPTION, null, false)
  assert.match(reads[0], /weight_grams=5$/)
  assert.match(reads[1], /weight_grams=20$/)
  assert.equal(reads[2], null)
})

test('range purchase sends fractional grams, adds only after quote success and measures the returned amount', async () => {
  const writes = [], additions = [], events = []
  const selection = { productId: product.id, karat: '18k', goldOptionId: OPTION, weight: '5.125' }
  const load = sourceLoader({
    react: { useState: () => [1, () => {}] }, '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/input': { Input: 'Input' }, '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    './wishlist-button': { WishlistButton: 'Wishlist' },
    '@/stores/hooks/use-store-product': { useStoreProduct: () => selection },
    '@/stores/hooks/use-cart': { useCart: () => ({ items: [], isHydrated: true, addItem: (...args) => additions.push(args) }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    '@/lib/analytics/events': { trackEcommerce: (...args) => events.push(args) },
    '@/hooks/use-api-request': { useApiRequest: () => ({ execute: async (...args) => {
      writes.push(args)
      return { data: { items: [{ ...args[2].items[0], name: 'Bracelet', weight_grams: '5.125', unit_price: '700000.00' }] } }
    } }) },
  })
  const { ProductPurchaseControls } = load('components/catalog/product-purchase-controls.tsx')
  const render = () => ProductPurchaseControls({ product, price: { amount: 700000, available: true }, pricePending: false })
  const button = () => findAll(render(), (node) => node.type === 'Button' && node.props.onClick)[0]
  await button().props.onClick()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(writes[0][2].items[0].weight_grams, 5.125)
  assert.equal(additions[0][7], 5.125)
  assert.equal(events[0][1][0].price, 700000)
  selection.weight = '1.5555'
  assert.equal(button().props.disabled, true)
})
