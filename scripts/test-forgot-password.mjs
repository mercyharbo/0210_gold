import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { ApiError } = load('lib/api/client.ts')
const { passwordResetRequestSchema } = load('lib/validations/authentication.ts')
const email = 'ada@example.com'
const limited = (code, retryAfter) => new ApiError({ status: 429, code, retryAfter, message: 'Please wait.' })

function harness() {
  const calls = [], routes = [], fields = [], toasts = [], state = []
  const lock = { current: false }
  let index
  const request = {
    error: null,
    loading: false,
    result: { success: true, message: 'If eligible, check your email.', data: { accepted: true, next_action: 'none' } },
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
    email,
    register: (name, options) => ({ name, ...options }),
    setError: (...args) => fields.push(args),
    formState: { errors: {} },
    handleSubmit: handler => () => handler({ email: form.email.trim(), code: 'ignored' }),
  }
  const ui = sourceLoader({
    react: {
      useRef: () => lock,
      useState: initial => {
        const i = index++
        if (!(i in state)) state[i] = initial
        return [state[i], value => { state[i] = value }]
      },
      useEffect: () => {},
    },
    'next/navigation': { useRouter: () => ({ push: route => routes.push(route) }) },
    'next/link': { default: 'Link' },
    'react-hook-form': { useForm: () => form, useWatch: () => form.email },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/lib/api/client': { ApiError },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/field': { Field: 'Field', FieldLabel: 'Label', FieldError: 'Error' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/spinner': { Spinner: 'Spinner' },
    './login-feedback': { LoginFeedback: 'Feedback' },
  })
  const { ForgotPasswordForm } = ui('components/auth/forgot-password-form.tsx')
  const render = () => {
    index = 0
    const tree = ForgotPasswordForm()
    const props = type => findAll(tree, node => node.type === type)[0].props
    return {
      submit: props('form').onSubmit, disabled: props('Button').disabled,
      feedback: props('Feedback'), input: props('Input'),
      links: findAll(tree, node => node.type === 'Link').map(node => node.props.href),
    }
  }
  return { render, calls, routes, fields, toasts, request, form }
}

test('only accepts a valid trimmed address within the server length limit', () => {
  assert.deepEqual(passwordResetRequestSchema.parse({ email: ' ' + email, password: 'ignored' }), { email })
  for (const value of ['', 'ada', 'a'.repeat(321) + '@example.com']) {
    assert.equal(passwordResetRequestSchema.safeParse({ email: value }).success, false)
  }
})

test('submits only email once and navigates without identifiers after acceptance', async () => {
  const h = harness()
  const view = h.render()
  await Promise.all([view.submit(), view.submit()])
  await h.render().submit()
  assert.deepEqual(h.calls, [['post', '/auth/password-reset/request', { email }]])
  assert.deepEqual(h.routes, ['/change-password'])
  assert.deepEqual(h.toasts, [[h.request.result.message, 'info']])
  assert.equal(h.render().disabled, true)
})

test('unexpected acknowledgements keep the customer on the form', async () => {
  const h = harness()
  for (const data of [null, { accepted: false, next_action: 'none' }, { accepted: true, next_action: 'sign_in' }]) {
    h.request.result.data = data
    await h.render().submit()
    assert.equal(h.render().disabled, false)
  }
  assert.deepEqual(h.routes, [])
  assert.equal(h.toasts.length, 3)
})

test('field errors receive focus and can be corrected without losing the email', async () => {
  const h = harness()
  h.request.failure = new ApiError({
    status: 422, code: 'VALIDATION_ERROR', message: 'Check your details.', fieldErrors: { email: ['Check email.'] },
  })
  await h.render().submit()
  assert.deepEqual(h.fields, [['email', { message: 'Check email.' }, { shouldFocus: true }]])
  assert.equal(h.form.email, email)
  assert.equal(h.toasts[0][0], 'Check your details.')
  h.render().input.onChange()
  assert.equal(h.render().feedback.error, null)
  h.request.failure = null
  await h.render().submit()
  assert.deepEqual(h.routes, ['/change-password'])
})

test('email waits block Enter and casing changes but permit corrections and existing codes', async () => {
  const h = harness()
  h.request.failure = limited('AUTH_RATE_LIMITED', '37')
  await h.render().submit()
  h.form.email = ' ' + email.toUpperCase()
  h.render().input.onChange()
  const view = h.render()
  assert.equal(view.disabled, true)
  assert.equal(view.feedback.seconds, 37)
  assert.deepEqual(view.links, ['/change-password', '/login'])
  await view.submit()
  assert.equal(h.calls.length, 1)
  h.form.email = 'other@example.com'
  assert.equal(h.render().disabled, false)
  assert.equal(h.render().feedback.error, null)
  h.form.email = email
  assert.equal(h.render().disabled, true)
})

test('shared waits apply across addresses and provider errors without a delay never invent one', async () => {
  const h = harness()
  h.request.failure = limited('RATE_LIMITED', '14')
  await h.render().submit()
  h.form.email = 'other@example.com'
  assert.equal(h.render().disabled, true)
  h.request.error = limited('AUTH_RATE_LIMITED')
  assert.equal(h.render().feedback.seconds, 0)
  assert.equal(h.render().disabled, false)
  assert.equal(h.calls.length, 1)
})
