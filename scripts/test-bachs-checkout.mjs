import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const state = load('lib/commerce/checkout-state.ts')
const { openBachsCheckout } = load('lib/commerce/bachs.ts')
const { checkoutDraft } = load('lib/commerce/checkout.ts')

test('identity waits, selects signed-in automatically and never falls back on account/provider failures', () => {
  assert.equal(state.checkoutIdentity(false, undefined, true).ready, false)
  assert.deepEqual(state.checkoutIdentity(true, undefined, false), { ready: true, checkoutType: 'signed_in' })
  assert.equal(state.checkoutIdentity(false, { status: 401, code: 'UNAUTHENTICATED' }, false).ready, true)
  for (const error of [{ status: 503 }, { status: 403 }, { status: 401, code: 'INVALID_SESSION' }]) {
    assert.equal(state.checkoutIdentity(false, error, false).ready, false)
  }
  assert.equal(state.checkoutIdentity(true, { status: 401, code: 'UNAUTHENTICATED' }, false).ready, false)
})

test('only matching, unexpired quotes are payable; changed inputs require new acceptance', () => {
  const quote = { id: 'quote-id', total: '2000.00' }
  assert.equal(state.reviewedQuote(quote, 'same', 'same', ''), quote)
  assert.equal(state.reviewedQuote(quote, 'old', 'changed', ''), undefined)
  assert.equal(state.reviewedQuote(quote, 'same', 'same', 'quote-id'), undefined)
})

test('recovery comparison detects changed bags, changed delivery/contact and older unverifiable records', async () => {
  const original = await state.checkoutDetailsHash('original details')
  const changed = await state.checkoutDetailsHash('different details')
  const record = { cartSignature: 'bag', detailsHash: original }
  assert.equal(state.recoveryConflict(record, 'bag', original), false)
  assert.equal(state.recoveryConflict(record, 'bag', changed), true)
  assert.equal(state.recoveryConflict(record, 'changed-bag', original), true)
  assert.equal(state.recoveryConflict({ cartSignature: 'bag' }, 'bag', original), true)
  assert.doesNotMatch(original, /original|details/)
})

test('incomplete delivery does not produce a full quote and payloads contain no prices', () => {
  const items = [{ product: { id: 'id' }, quantity: 1 }]
  assert.equal(checkoutDraft(items, undefined, 'guest').body, undefined)
  const draft = checkoutDraft(items, { email: 'guest@example.invalid', state: 'Lagos' }, 'guest')
  assert.doesNotMatch(JSON.stringify(draft.body), /unit_price|subtotal|delivery|total/)
})

test('official overlay initializes once, uses the sandbox origin and keeps lifecycle events separate from payment truth', async () => {
  const initialized = []
  const openings = []
  const events = []
  const sdk = { Initialize: (options) => initialized.push(options), Checkout: { open: async (options) => openings.push(options) } }
  await openBachsCheckout(sdk, 'https://sandbox-checkout.bachs.io/c/one', (event) => events.push(event.type))
  await openBachsCheckout(sdk, 'https://sandbox-checkout.bachs.io/c/one', () => {})
  assert.equal(initialized.length, 1)
  assert.equal(initialized[0].baseUrl, 'https://sandbox-checkout.bachs.io')
  assert.equal(openings[0].checkoutUrl, 'https://sandbox-checkout.bachs.io/c/one')
  openings[0].onEvent({ type: 'checkout.completed', data: { status: 'paid' } })
  assert.deepEqual(events, ['checkout.completed'])
  await assert.rejects(openBachsCheckout(sdk, 'https://untrusted.bachs.io/c/one', () => {}))
})

test('SDK failure can use the exact existing session URL without creating a second session', async () => {
  const url = 'https://sandbox-checkout.bachs.io/c/existing'
  const sdk = { Initialize: () => {}, Checkout: { open: async (options) => {
    assert.equal(options.checkoutUrl, url)
    throw Error('script unavailable')
  } } }
  await assert.rejects(openBachsCheckout(sdk, url, () => {}), /script unavailable/)
})
