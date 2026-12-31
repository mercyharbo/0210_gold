import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { verificationSchema } = load('lib/validations/authentication.ts')
const { ApiError } = load('lib/api/client.ts')
const values = { email: 'ada@example.com', code: '012345' }
const accepted = next_action => ({ success: true, data: { accepted: true, next_action } })
const limited = code => new ApiError({ status: 429, code, retryAfter: '20', message: 'Wait.' })

function harness() {
  const calls = [], resets = [], fields = [], routes = [], focus = [], toasts = []
  const locked = { current: false }
  let index
  const requests = ['sign_in', 'none'].map(action => ({
    error: null,
    result: accepted(action),
    clearError() { this.error = null },
    async execute(...args) {
      calls.push(args)
      if (this.failure) throw this.failure
      return this.result
    },
  }))
  const form = {
    register: (name, options) => ({ name, ...options }),
    handleSubmit: handler => () => handler(values),
    getValues: name => ' ' + values[name] + ' ',
    resetField: name => resets.push(name),
    setFocus: name => focus.push(name),
    setError: (...args) => fields.push(args),
    formState: { errors: {} },
    trigger: async () => true,
  }
  const ui = sourceLoader({
    react: { useEffect: () => {}, useState: initial => [initial, () => {}], useRef: () => locked },
    'next/navigation': { useRouter: () => ({ replace: path => routes.push(path) }) },
    'react-hook-form': { useForm: () => form },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => requests[index++] },
    '@/stores/hooks/use-store-verification': { useStoreVerification: () => ({ email: values.email }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/lib/api/client': { ApiError },
    '@/components/ui/input': { Input: 'Input' },
    '../ui/field': { Field: 'Field', FieldLabel: 'Label', FieldError: 'Error', FieldGroup: 'Group' },
    './verification-code-field': { VerificationCodeField: 'Code' },
    './verification-actions': { VerificationActions: 'Actions' },
  })
  const verify = ui('components/auth/verify-email.tsx').default
  const render = () => {
    index = 0
    const tree = verify({})
    const props = type => findAll(tree, node => node.type === type)[0].props
    return {
      ...props('Actions'), submit: props('form').onSubmit,
      complete: props('Code').onComplete, change: props('Input').onChange,
    }
  }
  return { render, requests, form, calls, routes, fields, resets, focus, toasts }
}

test('preserves leading zeros and rejects malformed codes', () => {
  assert.deepEqual(verificationSchema.parse({ ...values, email: ' ada@example.com ' }), values)
  for (const code of [123456, '12345', '0123456', '01234a', '１２３４５６']) {
    assert.equal(verificationSchema.safeParse({ ...values, code }).success, false)
  }
})

test('completion, Enter and resend cannot race or submit again during navigation', async () => {
  const h = harness()
  const view = h.render()
  view.complete()
  await Promise.all([view.submit(), view.onResend()])
  await view.submit()
  assert.deepEqual(h.calls, [['post', '/auth/email-verification/confirm', values]])
  assert.deepEqual(h.routes, ['/login'])
})

test('invalid or expired code stays editable and the provider message receives focus', async () => {
  for (const code of ['CODE_EXPIRED', 'INVALID_CODE']) {
    const h = harness()
    h.requests[0].failure = new ApiError({ status: 400, code, message: 'Try another code.' })
    await h.render().submit()
    assert.deepEqual(h.fields, [['code', { message: 'Try another code.' }, { shouldFocus: true }]])
    assert.deepEqual(h.resets, [])
    assert.deepEqual(h.routes, [])
    h.requests[0].failure = null
    await h.render().submit()
    assert.deepEqual(h.routes, ['/login'])
  }
})

test('resend validates email, preserves code on failure and resets once on acceptance', async () => {
  const h = harness()
  h.form.trigger = async () => false
  await h.render().onResend()
  assert.deepEqual(h.calls, [])
  h.form.trigger = async () => true
  h.requests[1].failure = new Error('Offline')
  await h.render().onResend()
  assert.deepEqual(h.resets, [])
  h.requests[1].failure = null
  const view = h.render()
  await Promise.all([view.onResend(), view.onResend(), view.submit()])
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.calls[1], ['post', '/auth/email-verification/request', { email: values.email }])
  assert.deepEqual(h.resets, ['code'])
  assert.deepEqual(h.focus, ['code'])
  view.change()
  assert.deepEqual(h.resets, ['code', 'code'])
})

test('unexpected actions never navigate or discard the code', async () => {
  const h = harness()
  h.requests[0].result = accepted('none')
  h.requests[1].result = accepted('sign_in')
  await h.render().submit()
  await h.render().onResend()
  assert.deepEqual(h.routes, [])
  assert.deepEqual(h.resets, [])
  assert.deepEqual(h.toasts.map(item => item[1]), ['failure', 'failure'])
})

test('local waits are independent and shared limits block both handlers', async () => {
  const h = harness()
  h.requests[0].error = limited('AUTH_RATE_LIMITED')
  const view = h.render()
  assert.equal(view.verifyWait, 20)
  assert.equal(view.resendPaused, false)
  await view.submit()
  view.complete()
  await view.onResend()
  assert.equal(h.calls.length, 1)
  assert.equal(h.render().verifyPaused, true)
  h.requests[0].error = null
  h.requests[1].error = limited('AUTH_RATE_LIMITED')
  assert.equal(h.render().verifyPaused, false)
  assert.equal(h.render().resendPaused, true)
  h.requests[1].error = limited('RATE_LIMITED')
  await h.render().onResend()
  await h.render().submit()
  assert.equal(h.calls.length, 1)
  h.requests[1].error = new ApiError({ status: 429, code: 'AUTH_RATE_LIMITED', message: 'Wait.' })
  assert.equal(h.render().resendWait, 0)
})
