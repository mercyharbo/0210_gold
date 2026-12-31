import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { ApiError } = load('lib/api/client.ts')
const { passwordResetSchema } = load('lib/validations/authentication.ts')
const password = ' Example-42! '
const payload = { email: 'ada@example.com', code: '012345', password }
const values = { ...payload, confirmPassword: password }

function harness() {
  const calls = [], fields = [], toasts = [], actions = []
  const lock = { current: false }
  let completed = ''
  const request = {
    error: null,
    result: { success: true, data: { accepted: true, next_action: 'sign_in' }, message: 'Password reset.' },
    clearError() { this.error = null },
    async execute(...args) {
      calls.push(args)
      if (this.failure) {
        this.error = this.failure
        throw this.error
      }
      return this.result
    },
  }
  const form = {
    formState: { errors: {} },
    handleSubmit: handler => () => handler(values),
    setError: (...args) => fields.push(args),
    reset: () => actions.push('clear form'),
  }
  const isUserScopedKey = () => true
  const ui = sourceLoader({
    react: {
      useRef: () => lock, useEffect: () => {},
      useState: initial => initial === '' ? [completed, value => { completed = value }] : [initial],
    },
    swr: { useSWRConfig: () => ({ mutate: async (...args) => {
      actions.push(args)
      if (request.cacheFailure) throw new Error('Cache failure')
    } }) },
    'next/navigation': { useRouter: () => ({ refresh: () => actions.push('refresh') }) },
    'next/link': { default: 'Link' },
    'react-hook-form': { useForm: () => form },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/lib/auth/client-session': { isUserScopedKey, resetSessionUi: () => actions.push('clear UI') },
    '@/lib/api/client': { ApiError },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/spinner': { Spinner: 'Spinner' },
    './change-password-fields': { ChangePasswordFields: 'Fields' },
    './login-feedback': { LoginFeedback: 'Feedback' },
  })
  const { ChangePasswordForm } = ui('components/auth/change-password-form.tsx')
  const render = () => {
    const tree = ChangePasswordForm()
    const props = type => findAll(tree, node => node.type === type)[0]?.props
    return {
      submit: props('form')?.onSubmit, disabled: props('Button').disabled,
      feedback: props('Feedback'), message: props('p').children,
      links: findAll(tree, node => node.type === 'Link').map(node => node.props.href),
    }
  }
  return { render, calls, fields, request, actions, toasts, isUserScopedKey }
}

test('matches signup rules, requires exact confirmation and preserves passwords and leading zeros', () => {
  assert.deepEqual(passwordResetSchema.parse({ ...values, email: ' ada@example.com ' }), values)
  for (const candidate of ['lowercase1!', 'UPPERCASE1!', 'NoNumber!', 'NoSymbol1 ', 'Aa1!', 'Aa1!'.repeat(33)]) {
    assert.equal(passwordResetSchema.safeParse({ ...values, password: candidate, confirmPassword: candidate }).success, false)
  }
  for (const code of ['12345', '0123456', 'a12345']) {
    assert.equal(passwordResetSchema.safeParse({ ...values, code }).success, false)
  }
  const mismatch = passwordResetSchema.safeParse({ ...values, confirmPassword: password.trim() })
  assert.deepEqual(mismatch.error.issues[0].path, ['confirmPassword'])
})

test('only submits the three server fields once, then clears private state and offers sign-in', async () => {
  const h = harness()
  const view = h.render()
  await Promise.all([view.submit(), view.submit()])
  await view.submit()
  assert.deepEqual(h.calls, [['post', '/auth/password-reset/confirm', payload]])
  assert.deepEqual(h.actions, ['clear form', 'clear UI', [h.isUserScopedKey, undefined, { revalidate: false }], 'refresh'])
  assert.equal(h.render().submit, undefined)
  assert.equal(h.render().message, h.request.result.message)
  assert.deepEqual(h.render().links, ['/login'])
})

test('invalid and expired codes focus the input without erasing the form', async () => {
  for (const code of ['INVALID_CODE', 'CODE_EXPIRED']) {
    const h = harness()
    h.request.failure = new ApiError({ code, status: 400, message: 'Request another code.' })
    await h.render().submit()
    assert.deepEqual(h.fields, [['code', { message: 'Request another code.' }, { shouldFocus: true }]])
    assert.deepEqual(h.actions, [])
    assert.ok(h.render().links.includes('/forgot-password'))
    h.request.failure = null
    await h.render().submit()
    assert.equal(h.calls.length, 2)
  }
})

test('server delay blocks both the button and Enter', async () => {
  const h = harness()
  h.request.failure = new ApiError({ status: 429, code: 'AUTH_RATE_LIMITED', message: 'Wait.', retryAfter: '31' })
  await h.render().submit()
  assert.equal(h.render().disabled, true)
  assert.equal(h.render().feedback.seconds, 31)
  await h.render().submit()
  assert.equal(h.calls.length, 1)
})

test('unconfirmed sign-out shows the server warning without offering to repeat the reset', async () => {
  const h = harness()
  h.request.failure = new ApiError({ status: 503, code: 'SESSION_REVOCATION_UNCONFIRMED', message: 'Contact support.' })
  await h.render().submit()
  assert.equal(h.render().message, 'Contact support.')
  assert.equal(h.render().submit, undefined)
  assert.deepEqual(h.actions, [])
})

test('unexpected next action is never treated as a password change', async () => {
  const h = harness()
  h.request.result.data.next_action = 'none'
  await h.render().submit()
  assert.deepEqual(h.actions, [])
  assert.equal(h.toasts[0][1], 'failure')
  assert.equal(h.render().disabled, false)
})

test('a cache failure after confirmation forces fresh sign-in without a second reset', async t => {
  const h = harness()
  h.request.cacheFailure = true
  const routes = []
  globalThis.window = { location: { replace: path => routes.push(path) } }
  t.after(() => { delete globalThis.window })
  await h.render().submit()
  assert.deepEqual(routes, ['/login'])
  assert.deepEqual(h.toasts, [['Password reset.', 'success']])
  assert.equal(h.calls.length, 1)
})
