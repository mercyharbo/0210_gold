import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/profile-address-harness.mjs'

const RINGS = '11111111-1111-4111-8111-111111111111'
const CHAINS = '22222222-2222-4222-8222-222222222222'
const RETIRED = '33333333-3333-4333-8333-333333333333'
const categories = [
  { id: RINGS, name: 'Rings', description: 'Gold rings' },
  { id: CHAINS, name: 'Chains', description: null },
]
const find = (node, type) => findAll(node, (child) => child.type === type)[0]

function harness({ selected = [RINGS] } = {}) {
  const calls = [], toasts = [], errors = [], resets = [], saved = [], outdated = []
  const reads = {
    profile: { data: { data: { id: 'account-a' } } },
    categories: { data: { data: categories }, mutate: async () => { calls.push(['categories-refresh']) } },
    preferences: { data: { data: { category_ids: [RINGS] } },
      mutate: async (...args) => { calls.push(['preferences-mutate', ...args]) } },
  }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    return { message: 'Shopping preferences saved.', data: { category_ids: args[2].category_ids } }
  } }
  const form = {
    control: {}, formState: { errors: {}, isDirty: true },
    reset: (value) => resets.push(value), clearErrors: () => {},
    setError: (name, value) => errors.push([name, value]),
    setValue: (...args) => calls.push(['setValue', ...args]),
    handleSubmit: (submit) => submit,
  }
  const load = sourceLoader({
    react: { useRef: () => ({ current: null }) },
    'react-hook-form': { useForm: () => form, useWatch: () => selected },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-account-endpoint': {
      useAccountProfile: () => reads.profile, useAccountPreferences: () => reads.preferences,
    },
    '@/hooks/use-catalog-endpoint': { useCatalogCategories: () => reads.categories },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/ui/api-feedback': { ApiFeedback: 'ApiFeedback' },
    '@/components/ui/button': { Button: 'Button' },
    './profile-loading': { PreferencesLoading: 'PreferencesLoading' },
    './preference-category-option': { PreferenceCategoryOption: 'Option' },
    './profile-preferences-form': { ProfilePreferencesForm: function PreferencesForm() {} },
  })
  const { ProfilePreferencesTab } = load('components/profile/profile-preferences-tab.tsx')
  const { ProfilePreferencesForm } = load('components/profile/profile-preferences-form.tsx')
  const renderForm = (props = {}) => ProfilePreferencesForm({
    categories, savedIds: [RINGS], onSaved: (response) => saved.push(response),
    onCategoriesOutdated: () => outdated.push(true), ...props,
  })
  const submit = (categoryIds) => find(renderForm(), 'form').props.onSubmit({ categoryIds })
  return { load, calls, toasts, errors, resets, saved, outdated, reads, request, form,
    tab: () => ProfilePreferencesTab(), renderForm, submit }
}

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
  assert.equal(JSON.stringify(empty.tab()).includes('No collections'), true)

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
  form.props.onSaved(h.saved[0])
  assert.deepEqual(h.calls.at(-1), ['preferences-mutate', h.saved[0], { revalidate: true }])
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 1)
})

test('an explicit empty selection clears all preferences', async () => {
  const h = harness()
  await h.submit([])
  assert.deepEqual(h.calls[0], ['put', '/account/category-preferences', { category_ids: [] }])
})

test('unavailable selections block saving and ask for review', async () => {
  const h = harness({ selected: [RINGS, RETIRED] })
  assert.equal(JSON.stringify(h.renderForm()).includes('no longer available'), true)
  await h.submit([RINGS, RETIRED])
  assert.equal(h.calls.filter((call) => call[0] === 'put').length, 0)
  assert.equal(h.errors[0][0], 'categoryIds')
})

test('save failures preserve input, map indexed field errors and refresh outdated choices', async () => {
  const h = harness()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.execute = async () => { throw new ApiError({ status: 422, code: 'INVALID_CATEGORY',
    message: 'One or more categories are unavailable.', fieldErrors: { 'category_ids.0': ['Inactive category.'] } }) }
  await h.submit([RINGS])
  assert.equal(h.outdated.length, 1)
  assert.deepEqual(h.errors, [['categoryIds', { message: 'Inactive category.' }]])
  assert.deepEqual(h.toasts, [['One or more categories are unavailable.', 'failure']])
  assert.equal(h.resets.length, 0)
  assert.equal(h.saved.length, 0)

  const session = harness()
  const SessionError = session.load('lib/api/client.ts').ApiError
  session.request.execute = async () => { throw new SessionError({ status: 401, code: 'AUTH_REQUIRED', message: 'Sign in again.' }) }
  await session.submit([RINGS])
  assert.deepEqual(session.toasts, [['Sign in again.', 'failure']])
  assert.equal(session.errors.length, 0)
  assert.equal(session.resets.length, 0)
})
