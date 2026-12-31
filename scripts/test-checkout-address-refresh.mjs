import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { address, findAll, mountSavedAddresses } from './helpers/checkout-address-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

test('cached defaults are hidden until the checkout read finishes and late results respect typing', async () => {
  for (const typed of [false, true]) {
    const h = mountSavedAddresses()
    let finish
    h.read.mutate = () => new Promise((resolve) => { finish = resolve })
    const loading = h.render()
    assert.equal(find(loading, 'Select'), undefined)
    h.effects()
    assert.equal(h.writes.length, 0)
    if (typed) {
      h.values.address_line_1 = 'New street'
      h.dirty.add('address_line_1')
    }
    h.read.data = { data: [{ ...address, id: 'office', address_line_1: 'Current street' }] }
    finish()
    await Promise.resolve()
    h.render()
    h.effects()
    assert.ok(h.values.address_line_1.startsWith(typed ? 'New street' : 'Current street'))
    assert.equal(h.writes.length, typed ? 0 : 6)
  }
})

test('failed reads suppress cached address details and refresh never changes an existing draft', async () => {
  const h = mountSavedAddresses()
  h.render()
  h.effects()
  await Promise.resolve()
  h.render()
  h.effects()
  const before = { ...h.values }
  h.read.error = { status: 401, message: 'Sign in again.' }
  const denied = h.render()
  assert.equal(find(denied, 'Select'), undefined)
  assert.doesNotMatch(JSON.stringify(denied), /Example Road|Delivery Recipient/)
  assert.equal(find(denied, 'Feedback').props.message, 'Sign in again.')
  h.read.error = undefined
  find(h.render(), 'Button').props.onClick()
  assert.equal(h.retries(), 2)
  h.read.isValidating = true
  const refreshing = h.render()
  assert.equal(find(refreshing, 'Select').props.disabled, true)
  assert.equal(find(refreshing, 'Button').props.disabled, true)
  h.read.data = { data: [{ ...address, address_line_1: 'Changed street' }] }
  h.read.isValidating = false
  h.render()
  h.effects()
  assert.deepEqual(h.values, before)
})

test('two saved addresses in the same area can be distinguished before changing the contact fields', async () => {
  const h = mountSavedAddresses()
  h.read.data.data.push({ ...address, id: 'second', is_default: false, address_line_2: 'Flat 3' })
  h.render()
  h.effects()
  await Promise.resolve()
  const tree = h.render()
  const labels = findAll(tree, (node) => node.type === 'SelectItem').map((item) => item.props.children)
  assert.match(labels[1], /Example Road, Flat 2/)
  assert.match(labels[2], /Example Road, Flat 3/)
  assert.equal(find(tree, 'SelectTrigger').props['aria-describedby'], 'checkout-saved-address-help')
  const { CheckoutShippingForm } = h.load('components/checkout/checkout-shipping-form.tsx')
  const fields = findAll(CheckoutShippingForm({ signedIn: true }), (node) => ['SavedAddresses', 'TextField'].includes(node.type))
  assert.equal(fields[0].type, 'SavedAddresses')
  assert.equal(find(CheckoutShippingForm({ signedIn: false }), 'SavedAddresses'), undefined)
})

test('checkout keeps the shared address key and controls its own initial refresh', () => {
  const load = sourceLoader({
    './use-api-read': { useApiRead: (key, options) => ({ key, options }) },
  })
  const { useAccountAddresses } = load('hooks/use-account-endpoint.ts')
  const checkout = useAccountAddresses(true, { revalidateOnMount: false })
  assert.equal(checkout.key, '/api/account/addresses')
  assert.equal(checkout.options.revalidateOnMount, false)
  assert.equal(checkout.options.keepPreviousData, false)
  assert.equal(useAccountAddresses().options.revalidateOnMount, true)
  assert.equal(useAccountAddresses(false).key, null)
})
