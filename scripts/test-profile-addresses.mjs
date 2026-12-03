import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { address, addressHarness, findAll } from './helpers/profile-address-harness.mjs'

const validation = sourceLoader()('lib/validations/account-address.ts')
const values = validation.defaultAddressFormValues(address)
const find = (node, type) => findAll(node, (child) => child.type === type)[0]

test('address constraints, nullable clears and changed-only payloads match the API', () => {
  assert.equal(validation.accountAddressesSchema.safeParse([address]).success, true)
  assert.equal(validation.accountAddressesSchema.safeParse({ items: [address] }).success, false)
  for (const [field, length] of [['label', 100], ['postal_code', 20], ['address_line_2', 1000], ['delivery_notes', 1000]]) {
    assert.equal(validation.accountAddressSchema.safeParse({ ...values, [field]: 'a'.repeat(length) }).success, true)
    assert.equal(validation.accountAddressSchema.safeParse({ ...values, [field]: 'a'.repeat(length + 1) }).success, false)
  }
  const parsed = validation.accountAddressSchema.parse({ ...values, phone: '\u200e08012345678', label: '  ' })
  assert.equal(parsed.phone, values.phone)
  const create = validation.createAddressPayload(parsed)
  assert.equal(create.label, null)
  assert.equal(create.country, 'Nigeria')
  assert.equal(create.is_default, false)
  assert.equal('id' in create, false)
  assert.deepEqual(validation.changedAddressFields(values, address), {})
  assert.deepEqual(validation.changedAddressFields({ ...values, state: 'Ogun', local_area: 'Ifo' }, address), {
    state: 'Ogun', local_area: 'Ifo',
  })
  const patch = validation.changedAddressFields({ ...values, label: '', is_default: true }, { ...address, label: 'Home' })
  assert.deepEqual(patch, { label: null })
})

test('dialog creates, closes only after success and refreshes once', async () => {
  const h = addressHarness()
  await find(h.dialog(), 'form').props.onSubmit(values)
  assert.equal(h.calls[0][0], 'post')
  assert.equal(h.calls[0][1], '/account/addresses')
  assert.deepEqual(h.closed, [false])
  assert.equal(h.resets.length, 1)
  assert.deepEqual(h.calls.at(-1), ['refresh'])
  assert.deepEqual(h.toasts[0], ['Saved by API.', 'success'])
})

test('edit sends only changed fields, keeps default separate and ignores unchanged saves', async () => {
  const h = addressHarness()
  await find(h.dialog(address), 'form').props.onSubmit(values)
  assert.equal(h.calls.length, 0)
  await find(h.dialog(address), 'form').props.onSubmit({ ...values, label: 'Office', is_default: true })
  assert.deepEqual(h.calls[0], ['patch', '/account/addresses/address-id', { label: 'Office' }])
})

test('location loading, failures and mismatched pairs block saves without losing edit inputs', async () => {
  for (const mode of ['loading', 'failure', 'wrong-state', 'wrong-area']) {
    const h = addressHarness()
    if (mode === 'loading') h.areas.isLoading = true
    if (mode === 'failure') h.states.error = { message: 'Options unavailable.' }
    const submitted = { ...values, ...(mode === 'wrong-state' ? { state: 'Unknown' } : {}),
      ...(mode === 'wrong-area' ? { local_area: 'Unknown' } : {}) }
    await find(h.dialog(address), 'form').props.onSubmit(submitted)
    assert.equal(h.calls.length, 0)
    assert.equal(h.resets.length, 0)
    assert.equal(h.closed.length, 0)
  }
  const h = addressHarness()
  const controller = findAll(h.dialog(address), (node) => node.type === 'Controller' && node.props.name === 'state')[0]
  const field = { value: 'Lagos', onChange: (value) => h.selectState(value) }
  const select = find(controller.props.render({ field, fieldState: {} }), 'Select')
  select.props.onValueChange('')
  select.props.onValueChange('Lagos')
  assert.equal(h.calls.length, 0)
  select.props.onValueChange('Ogun')
  assert.deepEqual(h.calls[0], ['setValue', 'local_area', '', { shouldDirty: true, shouldValidate: undefined }])
})

test('API field errors focus the first field and preserve the form after failed saves', async () => {
  const h = addressHarness()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.execute = async () => { throw new ApiError({ message: 'Check the address.', status: 422,
    fieldErrors: { phone: ['Invalid number.'], local_area: ['Wrong LGA.'] } }) }
  await find(h.dialog(), 'form').props.onSubmit(values)
  assert.equal(h.errors.length, 2)
  assert.equal(h.focused[0], 'phone')
  assert.deepEqual(h.closed, [])
  assert.deepEqual(h.resets, [])
  assert.deepEqual(h.toasts.at(-1), ['Check the address.', 'failure'])
})

test('tab default and confirmed delete use IDs, server messages and shared refresh', async () => {
  const h = addressHarness()
  await find(h.tab(), 'AddressCard').props.onSetDefault()
  assert.deepEqual(h.calls[0], ['put', '/account/addresses/address-id/default'])
  find(h.tab(), 'AddressCard').props.onDelete()
  await find(h.tab(), 'ConfirmDialog').props.onConfirm()
  assert.deepEqual(h.calls[2], ['delete', '/account/addresses/address-id'])
  assert.equal(find(h.tab(), 'ConfirmDialog').props.isOpen, false)
  assert.equal(h.calls.filter(([method]) => method === 'refresh').length, 2)
})

test('failed delete stays open; refresh failure never repeats a successful write', async () => {
  const h = addressHarness()
  find(h.tab(), 'AddressCard').props.onDelete()
  h.request.execute = async () => { throw new Error('Delete rejected.') }
  await find(h.tab(), 'ConfirmDialog').props.onConfirm()
  assert.equal(find(h.tab(), 'ConfirmDialog').props.isOpen, true)
  assert.deepEqual(h.toasts.at(-1), ['Delete rejected.', 'failure'])
  h.request.execute = async (...args) => { h.calls.push(args); return { message: 'Deleted.' } }
  h.read.mutate = async () => { h.read.error = new Error('Refresh failed.') }
  await find(h.tab(), 'ConfirmDialog').props.onConfirm()
  assert.equal(h.calls.length, 1)
  assert.equal(find(h.tab(), 'ConfirmDialog').props.isOpen, false)
  assert.match(h.toasts.at(-1)[0], /saved.*refreshing/)
})

test('busy controls cannot mutate; API errors never become a false empty list', async () => {
  const h = addressHarness()
  h.request.loading = true
  await find(h.dialog(), 'form').props.onSubmit(values)
  await find(h.tab(), 'AddressCard').props.onSetDefault()
  assert.equal(h.calls.length, 0)
  h.read.data = undefined
  h.read.error = { message: 'Unavailable.' }
  assert.equal(find(h.tab(), 'ApiFeedback').props.message, 'Unavailable.')
  assert.equal(findAll(h.tab(), (node) => node.props?.children === 'No saved addresses yet').length, 0)
})

test('default failure keeps the current records and retry revalidates the shared GET', async () => {
  const h = addressHarness()
  h.request.execute = async () => { throw new Error('Default change rejected.') }
  await find(h.tab(), 'AddressCard').props.onSetDefault()
  assert.deepEqual(h.toasts.at(-1), ['Default change rejected.', 'failure'])
  assert.equal(h.read.data.data[0], address)
  assert.equal(h.calls.length, 0)
  h.read.error = { message: 'Refresh unavailable.' }
  await find(h.tab(), 'ApiFeedback').props.onRetry()
  assert.deepEqual(h.calls, [['refresh']])
  h.read.error = undefined
  h.read.data = { data: [] }
  assert.equal(findAll(h.tab(), (node) => node.props?.children === 'No saved addresses yet').length, 1)
})
