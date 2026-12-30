import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const values = new Map()
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: (key) => values.delete(key),
}
globalThis.window = { sessionStorage: globalThis.localStorage, localStorage: globalThis.localStorage }

const load = sourceLoader()
const cart = load('lib/commerce/cart.ts')
const checkout = load('lib/commerce/checkout.ts')
const recovery = load('lib/commerce/recovery.ts')
const money = load('lib/commerce/money.ts')
const { useCartStore } = load('stores/hooks/use-cart.ts')
const product = { id: 'server-id', name: 'Ring', slug: 'ring', category: 'Gold', imageSrc: '', imageAlt: 'Ring' }
const item = { product, quantity: 3, selectedKarat: '18k' }

test('cart and checkout payloads contain IDs, options and quantities; never browser prices', () => {
  const body = checkout.checkoutQuoteBody([{ ...item, unitPrice: 1 }], {
    email: 'guest@example.invalid', recipient_name: 'Example', state: 'Lagos', local_area: 'Ikeja',
  }, 'guest')
  assert.deepEqual(body.items, [{ product_id: 'server-id', quantity: 3, size: null, color: null, karat: '18k' }])
  assert.equal(body.email, 'guest@example.invalid')
  assert.equal(body.shipping.country, 'Nigeria')
  assert.equal(checkout.checkoutQuoteBody([item], { email: 'ignored@example.invalid' }, 'signed_in').email, undefined)
  assert.doesNotMatch(JSON.stringify(body), /unitPrice|subtotal|delivery|total|price/)
  assert.equal(cart.cartLines([{ ...item, selectedKarat: '9k' }])[0].karat, '9k')
  assert.throws(() => cart.cartLines([{ ...item, selectedKarat: '25k' }]))
  assert.equal(cart.validCartItem({ ...item, selectedSize: {} }), false)
})

test('display formatting preserves server decimals and does not manufacture missing prices', () => {
  assert.equal(money.formatServerMoney('123456.70'), '₦123,456.70')
  assert.equal(money.formatServerMoney('0.00'), '₦0.00')
  assert.equal(money.formatServerMoney(null), 'Price unavailable')
  assert.equal(money.formatServerMoney('NaN'), 'Price unavailable')
})

test('verified purchases remove only their quantities and cannot remove twice', () => {
  useCartStore.getState().clearCart()
  useCartStore.getState().addItem({ ...product, price: 1 }, 3, undefined, undefined, '18k')
  useCartStore.getState().addItem({ ...product, id: 'other-product' }, 2)
  assert.equal(useCartStore.getState().items[0].product.price, undefined)
  const line = { product_id: product.id, size: null, color: null, karat: '18k', quantity: 1 }
  useCartStore.getState().removePurchasedItems('verified-order', [line])
  useCartStore.getState().removePurchasedItems('verified-order', [line])
  assert.equal(useCartStore.getState().items[0].quantity, 2)
  assert.equal(useCartStore.getState().items[1].quantity, 2)
})

test('recovery retains opaque keys, ignores malformed data and fails closed on storage failure', () => {
  const record = { checkoutType: 'guest', quoteId: 'quote-id', orderKey: 'stable-order-key', paymentKey: 'stable-payment-key', cartSignature: 'ids-and-options' }
  recovery.saveCheckoutRecovery(record)
  assert.deepEqual(recovery.readCheckoutRecovery(), record)
  recovery.clearRejectedQuote('other-quote')
  assert.deepEqual(recovery.readCheckoutRecovery(), record)
  recovery.clearRejectedQuote('quote-id')
  assert.equal(recovery.readCheckoutRecovery(), null)
  values.set('0210-checkout-recovery', '{')
  assert.equal(recovery.readCheckoutRecovery(), null)
  const original = window.sessionStorage
  window.sessionStorage = { setItem: () => { throw Error('blocked') } }
  assert.throws(() => recovery.saveCheckoutRecovery(record), /browser storage/)
  window.sessionStorage = original
})

test('hosted payment redirect accepts only HTTPS Bachs destinations', () => {
  assert.equal(recovery.paymentDestination('https://checkout.bachs.io/c/test').hostname, 'checkout.bachs.io')
  for (const url of ['http://checkout.bachs.io/test', 'https://bachs.io.attacker.invalid', 'https://attacker.invalid', 'https://name:secret@checkout.bachs.io']) {
    assert.throws(() => recovery.paymentDestination(url), /could not be verified/)
  }
})
