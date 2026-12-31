import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { address, findAll, mountSavedAddresses } from './helpers/checkout-address-harness.mjs'

const select = (tree) => findAll(tree, (node) => node.type === 'Select')[0]
const mapping = sourceLoader()('lib/commerce/checkout-address.ts')

async function readyAddresses() {
  const h = mountSavedAddresses()
  h.render()
  h.effects()
  await Promise.resolve()
  return h
}

test('saved address mapping preserves delivery details but includes no email or money', () => {
  const mapped = mapping.checkoutAddressValues(address)
  assert.equal(mapped.address_line_1, '12 Example Road; Flat 2; Postal code: 100001; Delivery instructions: Call on arrival')
  assert.equal(mapped.state, 'Lagos')
  assert.equal(mapped.local_area, 'Ikeja')
  assert.equal('email' in mapped, false)
  assert.doesNotMatch(JSON.stringify(mapped), /price|subtotal|total|delivery_fee/)
  const minimal = mapping.checkoutAddressValues({ ...address, address_line_2: null, postal_code: null, delivery_notes: null, locality: null })
  assert.equal(minimal.address_line_1, address.address_line_1)
  assert.equal(minimal.locality, '')
})

test('default fills once and preserves account email and original saved record', async () => {
  const h = await readyAddresses(), original = structuredClone(address)
  h.render()
  h.effects()
  assert.equal(h.values.recipient_name, address.recipient_name)
  assert.equal(h.values.email, 'account@example.invalid')
  assert.equal(h.values.local_area, 'Ikeja')
  assert.equal(select(h.render()).props.value, address.id)
  h.effects()
  assert.equal(h.writes.length, 6)
  assert.deepEqual(address, original)
})

test('guests do not request or see saved addresses', () => {
  const h = mountSavedAddresses()
  assert.equal(h.render({ enabled: false }), null)
  h.effects()
  assert.deepEqual(h.readFlags, [false])
  assert.equal(h.writes.length, 0)
})

test('dirty delivery, prefilled drafts, recovery and payment preparation all suppress auto-fill', async () => {
  for (const kind of ['dirty', 'draft', 'recovery', 'payment']) {
    const h = await readyAddresses()
    if (kind === 'dirty') h.dirty.add('recipient_name')
    if (kind === 'draft') h.values.address_line_1 = 'Already entered street'
    if (kind === 'recovery') h.recover({ orderId: 'existing-order' })
    h.render({ disabled: kind === 'payment' })
    h.effects()
    assert.equal(h.writes.length, 0, kind)
  }
})

test('loading/errors remain recoverable; a missing default never selects the first address', async () => {
  const h = await readyAddresses()
  h.read.data = undefined
  h.read.isLoading = true
  assert.match(JSON.stringify(h.render()), /Loading saved addresses/)
  h.effects()
  h.read.isLoading = false
  h.read.error = { message: 'Addresses unavailable.' }
  const tree = h.render()
  findAll(tree, (node) => node.type === 'Feedback')[0].props.onRetry()
  h.effects()
  assert.equal(h.retries(), 2)
  assert.equal(h.writes.length, 0)
  h.read.error = undefined
  h.read.data = { data: [{ ...address, is_default: false }] }
  h.render()
  h.effects()
  assert.equal(h.writes.length, 0)
  select(h.render()).props.onValueChange(address.id)
  assert.equal(h.values.state, 'Lagos')
})

test('background changes and manual edits never overwrite checkout; manual mode preserves current values', async () => {
  const h = await readyAddresses()
  h.render()
  h.effects()
  h.values.phone = '08099999999'
  assert.equal(select(h.render()).props.value, 'manual')
  h.effects()
  h.read.data = { data: [{ ...address, recipient_name: 'Changed elsewhere', is_default: false }] }
  h.render()
  h.effects()
  assert.equal(h.values.phone, '08099999999')
  assert.equal(h.values.recipient_name, address.recipient_name)
  const before = { ...h.values }
  select(h.render()).props.onValueChange('manual')
  assert.deepEqual(h.values, before)
})

test('address switching updates the full pair and payment-busy controls cannot select another record', async () => {
  const h = await readyAddresses()
  const other = { ...address, id: 'other-id', state: 'Ogun', local_area: 'Ifo', is_default: false }
  h.read.data.data.push(other)
  h.render()
  h.effects()
  select(h.render()).props.onValueChange(other.id)
  assert.equal(h.values.state, 'Ogun')
  assert.equal(h.values.local_area, 'Ifo')
  const busy = select(h.render({ disabled: true }))
  assert.equal(busy.props.disabled, true)
  busy.props.onValueChange(address.id)
  assert.equal(h.values.local_area, 'Ifo')
})

test('overlength combined text remains intact, shows inline validation and cannot produce a valid quote draft', async () => {
  const h = await readyAddresses()
  h.read.data = { data: [{ ...address, address_line_1: 'x'.repeat(1000) }] }
  h.render()
  h.effects()
  await h.form.trigger()
  assert.ok(h.values.address_line_1.length > 1000)
  assert.match(h.values.address_line_1, /Delivery instructions: Call on arrival/)
  assert.match(h.form.formState.errors.address_line_1.message, /1,000/)
  const schema = h.load('lib/validations/checkout-details.ts').checkoutDetailsSchema
  const parsed = schema.safeParse(h.values)
  const draft = h.load('lib/commerce/checkout.ts').checkoutDraft([{ product: { id: 'product-id' }, quantity: 1 }], parsed.success ? parsed.data : undefined, 'signed_in')
  assert.equal(parsed.success, false)
  assert.equal(draft.body, undefined)
})

test('empty address book keeps manual entry available without a selector', async () => {
  const h = await readyAddresses()
  h.read.data = { data: [] }
  assert.equal(select(h.render()), undefined)
  h.effects()
  assert.equal(h.writes.length, 0)
})

test('location controls preserve an applied pair while options mount and clear LGA only for a real state change', async () => {
  const h = await readyAddresses()
  Object.assign(h.values, mapping.checkoutAddressValues(address))
  const { CheckoutShippingForm } = h.load('components/checkout/checkout-shipping-form.tsx')
  const controllers = findAll(CheckoutShippingForm({ signedIn: true }), (node) => node.type === 'Controller')
  let changes = 0
  const field = { value: 'Lagos', onChange: () => { changes++ } }
  const stateControl = controllers[0].props.render({ field, fieldState: {} })
  select(stateControl).props.onValueChange('')
  select(stateControl).props.onValueChange('Lagos')
  assert.equal(changes, 0)
  assert.equal(h.values.local_area, 'Ikeja')
  const areaControl = controllers[1].props.render({ field: { value: 'Ikeja' }, fieldState: {} })
  assert.equal(select(areaControl).props.disabled, true)
  assert.equal(findAll(areaControl, (node) => node.type === 'SelectValue')[0].props.children, 'Ikeja')
  select(stateControl).props.onValueChange('Ogun')
  assert.equal(h.values.local_area, '')
})

test('a different saved address changes the existing quote payload and invalidates the old payable quote', async () => {
  const h = await readyAddresses()
  const checkout = h.load('lib/commerce/checkout.ts')
  const { reviewedQuote } = h.load('lib/commerce/checkout-state.ts')
  const items = [{ product: { id: 'product-id' }, quantity: 1 }]
  const original = checkout.checkoutDraft(items, { ...h.values, ...mapping.checkoutAddressValues(address) }, 'signed_in')
  const changed = checkout.checkoutDraft(items, { ...h.values, ...mapping.checkoutAddressValues({ ...address, state: 'Ogun', local_area: 'Ifo' }) }, 'signed_in')
  const before = JSON.stringify(original.body), after = JSON.stringify(changed.body)
  assert.notEqual(before, after)
  assert.equal(reviewedQuote({ id: 'old-quote' }, before, after, ''), undefined)
  assert.equal(changed.body.shipping.local_area, 'Ifo')
  assert.equal('email' in changed.body, false)
  assert.doesNotMatch(after, /unit_price|subtotal|total|delivery_fee/)
})
