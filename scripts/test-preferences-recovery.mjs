import assert from 'node:assert/strict'
import test from 'node:test'
import { findAll } from './helpers/profile-address-harness.mjs'
import { harness, find, CHAINS, RINGS, RETIRED } from './helpers/preferences-harness.mjs'

const formNode = (tree) => findAll(tree, (node) => node.type?.name === 'PreferencesForm')[0]

test('invalid server preference IDs are rejected before initializing a form', () => {
  const { accountPreferencesSchema } = harness().load('lib/validations/account-preferences.ts')
  assert.equal(accountPreferencesSchema.safeParse({ category_ids: ['not-a-uuid'] }).success, false)
  assert.equal(accountPreferencesSchema.safeParse({ category_ids: [RINGS, RINGS] }).success, false)
  assert.equal(accountPreferencesSchema.safeParse({ category_ids: [] }).success, true)
})

test('background failures preserve the form but block saves; authorization errors suppress stale records', () => {
  const h = harness()
  const before = formNode(h.tab())
  h.reads.preferences.error = { status: 503, message: 'Temporarily unavailable.' }
  const after = formNode(h.tab())
  assert.equal(after.key, before.key)
  assert.equal(after.type, before.type)
  assert.equal(after.props.readUnavailable, true)
  const actions = find(h.renderForm(after.props), 'Actions')
  const { ProfileFormActions } = h.load('components/profile/profile-form-actions.tsx')
  assert.equal(find(ProfileFormActions({ ...actions.props, changed: true }), 'Button').props.disabled, true)
  h.reads.preferences.error = { status: 401, message: 'Sign in again.' }
  assert.equal(formNode(h.tab()), undefined)

  const profile = harness()
  profile.reads.profile.error = { status: 403, message: 'Account unavailable.' }
  assert.equal(formNode(profile.tab()), undefined)
  profile.reads.profile = { isLoading: true }
  assert.equal(profile.tab().type, 'PreferencesLoading')
})

test('an empty background catalog keeps the same form and requires explicit review of selections', async () => {
  const h = harness({ selected: [RINGS] })
  const before = formNode(h.tab())
  h.reads.categories.data = { data: [] }
  const after = formNode(h.tab())
  assert.equal(after.type, before.type)
  assert.equal(after.key, before.key)
  const tree = h.renderForm(after.props)
  const { PreferenceSelection } = h.load('components/profile/preference-selection.tsx')
  const panel = PreferenceSelection(find(tree, 'Selection').props)
  assert.equal(JSON.stringify(panel).includes('no longer available'), true)
  await find(tree, 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 0)
  find(panel, 'Button').props.onClick()
  assert.deepEqual(h.calls.at(-1), ['setValue', 'categoryIds', [], { shouldDirty: true }])
})

test('save followed by refresh failure keeps successful feedback and never repeats the PUT', async () => {
  const h = harness({ selected: [CHAINS] })
  h.reads.preferences.mutate = async (...args) => {
    h.calls.push(['refresh', ...args])
    if (!args.length) throw new Error('Read failed')
  }
  const props = formNode(h.tab()).props
  await find(h.renderForm(props), 'form').props.onSubmit({ categoryIds: [CHAINS] })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 1)
  assert.equal(h.toasts[0][1], 'success')
  assert.match(h.toasts[1][0], /were saved, but could not be refreshed/)
  assert.equal(h.resets.length, 1)
  assert.deepEqual(h.calls.find((call) => call[0] === 'refresh')[2], { revalidate: false })
})

test('keyboard submission cannot bypass read or mutation gates', async () => {
  const h = harness()
  let prevented = 0
  for (const props of [{ readUnavailable: true }, {}]) {
    h.request.loading = !props.readUnavailable
    await find(h.renderForm(props), 'form').props.onSubmit({ preventDefault: () => prevented++ })
  }
  assert.equal(prevented, 2)
  assert.equal(h.calls.length, 0)
})

test('category-refresh failure is handled by the read feedback and keeps the draft', async () => {
  const h = harness({ selected: [RETIRED] })
  h.reads.categories.mutate = async () => { throw new Error('Read failed') }
  const props = formNode(h.tab()).props
  await props.onCategoriesOutdated()
  assert.equal(h.resets.length, 0)
  assert.equal(h.calls.length, 0)
})
