import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/profile-address-harness.mjs'

import { RINGS, CHAINS, RETIRED, find, harness } from './helpers/preferences-harness.mjs'

test('schemas accept an explicit empty selection and reject unsafe payloads', () => {
  const schema = sourceLoader()('lib/validations/account-preferences.ts')
  assert.equal(schema.preferencesFormSchema.safeParse({ categoryIds: [] }).success, true)
  assert.equal(schema.preferencesFormSchema.safeParse({ categoryIds: [RINGS, CHAINS] }).success, true)
  assert.equal(schema.preferencesFormSchema.safeParse({ categoryIds: [RINGS, RINGS] }).success, false)
  assert.equal(schema.preferencesFormSchema.safeParse({ categoryIds: ['not-a-uuid'] }).success, false)
  const tooMany = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
  assert.equal(schema.preferencesFormSchema.safeParse({ categoryIds: tooMany }).success, false)
  assert.equal(schema.accountPreferencesSchema.safeParse({}).success, false)
  assert.equal(schema.accountPreferencesSchema.safeParse({ category_ids: null }).success, false)
})

test('tab separates loading, read failures and a genuine empty catalog', () => {
  const h = harness()
  h.reads.categories = { isLoading: true, mutate: async () => {} }
  assert.equal(h.tab().type, 'PreferencesLoading')

  h.reads.categories = { error: { message: 'Categories unavailable.' }, mutate: async () => {} }
  let tree = h.tab()
  assert.equal(find(tree, 'ApiFeedback').props.message, 'Categories unavailable.')
  assert.equal(findAll(tree, (node) => typeof node.type === 'function').length, 0)
  assert.equal(JSON.stringify(tree).includes('No collections'), false)

  const failedPreferences = harness()
  failedPreferences.reads.preferences = { error: { message: 'Preferences unavailable.' }, mutate: async () => {} }
  tree = failedPreferences.tab()
  assert.equal(find(tree, 'ApiFeedback').props.message, 'Preferences unavailable.')
  assert.equal(findAll(tree, (node) => typeof node.type === 'function').length, 0)

  const empty = harness()
  empty.reads.categories.data = { data: [] }
  const emptyForm = findAll(empty.tab(), (node) => typeof node.type === 'function')[0]
  assert.deepEqual(emptyForm.props.categories, [])
  assert.equal(JSON.stringify(empty.renderForm(emptyForm.props)).includes('No collections'), true)

  const form = findAll(harness().tab(), (node) => typeof node.type === 'function')[0]
  assert.equal(form.key, 'account-a')
  assert.deepEqual(form.props.savedIds, [RINGS])
})

test('form keeps catalog order and toggles the complete selection', () => {
  const h = harness()
  const options = findAll(h.renderForm(), (node) => node.type === 'Option')
  assert.deepEqual(options.map((node) => node.key), [RINGS, CHAINS])
  assert.deepEqual(options.map((node) => node.props.checked), [true, false])
  options[1].props.onCheckedChange(true)
  assert.deepEqual(h.calls.at(-1), ['setValue', 'categoryIds', [RINGS, CHAINS], { shouldDirty: true }])
})

test('save sends one complete PUT, applies the returned selection and refreshes only the read', async () => {
  const h = harness()
  await h.submit([RINGS, CHAINS])
  assert.deepEqual(h.calls[0], ['put', '/account/category-preferences', { category_ids: [RINGS, CHAINS] }])
  assert.deepEqual(h.toasts, [['Shopping preferences saved.', 'success']])
  assert.deepEqual(h.resets, [{ categoryIds: [RINGS, CHAINS] }])
  assert.equal(h.saved.length, 1)

  const form = findAll(h.tab(), (node) => typeof node.type === 'function')[0]
  await form.props.onSaved(h.saved[0])
  assert.deepEqual(h.calls.at(-2), ['preferences-mutate', h.saved[0], { revalidate: false }])
  assert.deepEqual(h.calls.at(-1), ['preferences-mutate'])
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 1)
})

test('an explicit empty selection clears all preferences', async () => {
  const h = harness()
  await h.submit([])
  assert.deepEqual(h.calls[0], ['put', '/account/category-preferences', { category_ids: [] }])
})

test('unavailable selections block saving and ask for review', async () => {
  const h = harness({ selected: [RINGS, RETIRED] })
  const unavailable = findAll(h.renderForm(), (node) => node.type === 'Selection' && node.props.unavailable)[0]
  assert.equal(unavailable.props.count, 1)
  unavailable.props.onClear()
  assert.deepEqual(h.calls.at(-1)[2], [RINGS])
  await h.submit([RINGS, RETIRED])
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 0)
  assert.equal(h.errors[0][0], 'categoryIds')
})

test('save failures preserve input, map indexed field errors and refresh outdated choices', async () => {
  const h = harness()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.execute = async () => { throw new ApiError({ status: 422, code: 'INVALID_CATEGORY',
    message: 'One or more categories are unavailable.', fieldErrors: { 'category_ids.0': ['Inactive category.'] } }) }
  await h.submit([RINGS], [])
  assert.equal(h.outdated.length, 1)
  assert.deepEqual(h.errors, [['categoryIds', { message: 'Inactive category.' }]])
  assert.deepEqual(h.toasts, [['One or more categories are unavailable.', 'failure']])
  assert.equal(h.resets.length, 0)
  assert.equal(h.saved.length, 0)

  const session = harness()
  const SessionError = session.load('lib/api/client.ts').ApiError
  session.request.execute = async () => { throw new SessionError({ status: 401, code: 'AUTH_REQUIRED', message: 'Sign in again.' }) }
  await session.submit([RINGS], [])
  assert.deepEqual(session.toasts, [['Sign in again.', 'failure']])
  assert.equal(session.errors.length, 0)
  assert.equal(session.resets.length, 0)
})

test('clearing and discarding preferences are local until saved', () => {
  const h = harness({ selected: [RINGS, CHAINS] })
  const tree = h.renderForm()
  find(tree, 'Selection').props.onClear()
  assert.deepEqual(h.calls, [['setValue', 'categoryIds', [], { shouldDirty: true }]])
  find(tree, 'Actions').props.onDiscard()
  assert.deepEqual(h.resets, [{ categoryIds: [RINGS] }])
  const reordered = h.renderForm({ savedIds: [CHAINS, RINGS] })
  assert.equal(find(reordered, 'Actions').props.changed, false)
})

test('unconfirmed preference writes preserve the draft and never update the cache', async () => {
  for (const data of [undefined, {}, { category_ids: [CHAINS] }]) {
    const h = harness()
    h.request.execute = async () => ({ success: true, data })
    await h.submit([RINGS], [])
    assert.equal(h.toasts[0][1], 'failure')
    assert.equal(h.saved.length, 0)
    assert.equal(h.resets.length, 0)
  }
})

test('late preferences cannot populate another account, and refresh failures are warnings', async () => {
  const h = harness()
  const form = findAll(h.tab(), (node) => typeof node.type === 'function')[0]
  h.reads.profile.data.data.id = 'account-b'
  await form.props.onSaved({ data: { category_ids: [] } })
  assert.equal(h.calls.length, 0)
  h.reads.profile.data.data.id = 'account-a'
  h.reads.preferences.error = { message: 'Refresh failed' }
  await form.props.onSaved({ data: { category_ids: [] } })
  assert.equal(h.toasts[0][1], 'warning')
})
