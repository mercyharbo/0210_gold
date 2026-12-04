import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

function harness() {
  const calls = [], toasts = [], resets = [], errors = []
  let failure = null, refreshFailure = false
  const read = { data: { data: [{ karat: '18k', rate: '140000.00', updated_at: '2026-12-04T10:00:00Z' }] } }
  const form = { formState: { errors: {} }, register: () => ({}), handleSubmit: (handler) => handler,
    reset: (values) => resets.push(values), setError: (...args) => errors.push(args) }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    if (failure) throw failure
    return { success: true, status: 200, message: 'Supplier rates saved.', data: read.data.data }
  } }
  const stubs = {
    'react-hook-form': { useForm: () => form },
    swr: { useSWRConfig: () => ({ cache: new Map(), mutate: async (key) => {
      if (typeof key === 'function' && refreshFailure) throw new Error('Refresh failed')
    } }) },
    '@/hooks/use-admin-endpoint': { useAdminGoldRates: () => read },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    './admin-page-header': { AdminPageHeader: 'Heading' },
  }
  for (const [file, names] of Object.entries({ button: ['Button'], input: ['Input'], skeleton: ['Skeleton'],
    'api-feedback': ['ApiFeedback'], field: ['Field', 'FieldLabel', 'FieldError'] })) {
    stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  const load = sourceLoader(stubs), { AdminGoldRates } = load('components/admin/gold-rates.tsx')
  const render = () => {
    const formElement = findAll(AdminGoldRates(), (node) => typeof node.type === 'function')[0]
    return formElement.type(formElement.props)
  }
  return { render, calls, toasts, resets, errors, request, load, fail: (value) => { failure = value },
    failRefresh: () => { refreshFailure = true } }
}

test('supplier form sends one private replacement with no empty/fictional fallback rates', async () => {
  const h = harness()
  await h.render().props.onSubmit({ '18k': '140000.00', '22k': '', '24k': '' })
  assert.deepEqual(h.calls[0], ['put', '/admin/gold-rates', { rates: { '18k': '140000.00' } }])
  assert.equal(h.resets.length, 1)
  assert.deepEqual(h.toasts[0], ['Supplier rates saved.', 'success'])
})

test('supplier errors preserve drafts, map first field and do not reset after failure', async () => {
  const h = harness(), { ApiError } = h.load('lib/api/client.ts')
  h.fail(new ApiError({ status: 422, message: 'Check the rate.', fieldErrors: { 'rates.18k': ['Invalid rate.'] } }))
  await h.render().props.onSubmit({ '18k': '140000.00', '22k': '', '24k': '' })
  assert.equal(h.resets.length, 0)
  assert.equal(h.errors[0][0], '18k')
  assert.equal(h.errors[0][2].shouldFocus, true)
  assert.deepEqual(h.toasts[0], ['Check the rate.', 'failure'])
})

test('successful save followed by refresh failure is a separate warning', async () => {
  const h = harness()
  h.failRefresh()
  await h.render().props.onSubmit({ '18k': '140000.00', '22k': '', '24k': '' })
  assert.equal(h.calls.length, 1)
  assert.equal(h.resets.length, 1)
  assert.equal(h.toasts[0][1], 'success')
  assert.equal(h.toasts[1][1], 'warning')
})
