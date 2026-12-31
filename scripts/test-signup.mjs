import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { signupSchema } = load('lib/validations/authentication.ts')
const { ApiError } = load('lib/api/client.ts')
const values = { name: 'Ada James', email: 'ada+test@example.com', password: ' Example-42! ' }
const accepted = next_action => ({ success: true, data: { accepted: true, next_action } })
const limited = code => new ApiError({ status: 429, code, retryAfter: '31', message: 'Please wait.' })

function harness() {
  const calls = [], toasts = [], fields = [], destinations = [], emails = [], refs = [], states = []
  let index, requestIndex, refIndex, resets = 0
  const requests = ['verify_email', 'none', 'google'].map(action => ({
    error: null, loading: false, result: accepted(action),
    async execute(...args) {
      calls.push(args)
      if (this.failure) this.error = this.failure
      if (this.error) throw this.error
      return this.result
    },
  }))
  const ui = sourceLoader({
    react: {
      useState: initial => {
        const i = index++
        if (!(i in states)) states[i] = initial
        return [states[i], value => { states[i] = value }]
      },
      useRef: current => refs[refIndex++] ??= { current },
      useEffect: () => {},
    },
    'next/navigation': { useRouter: () => ({ replace: path => destinations.push(path) }) },
    'next/link': { default: 'Link' },
    'react-hook-form': { useForm: () => ({
      reset: () => { resets++ }, handleSubmit: fn => fn, formState: { errors: {} },
      setError: (...args) => fields.push(args),
    }) },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => requests[requestIndex++] },
    '@/stores/hooks/use-store-verification': { useStoreVerification: () => ({ prepare: email => emails.push(email) }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/lib/api/client': { ApiError },
    '@/components/ui/button': { Button: 'Button' },
    './google-button': { GoogleButton: 'Google' },
    './signup-fields': { SignupFields: 'Fields' },
    './login-feedback': { LoginFeedback: 'Feedback' },
  })
  const { SignupForm } = ui('components/auth/signup-form.tsx')
  const find = (type, label) => {
    index = requestIndex = refIndex = 0
    return findAll(SignupForm(), node => node.type === type && (!label || node.props.children === label))[0]?.props
  }
  return { requests, calls, toasts, fields, destinations, emails, find, resets: () => resets }
}

test('validation normalizes name and email only, drops roles and enforces signup password rules', () => {
  assert.deepEqual(signupSchema.parse({ ...values, role: 'admin', name: ' Ada James ', email: ' ' + values.email }), values)
  for (const password of ['lowercase42!', 'UPPERCASE42!', 'NoNumber!', 'NoSymbol42 ', 'Aa1!', 'Aa1!'.repeat(33)]) {
    assert.equal(signupSchema.safeParse({ ...values, password }).success, false)
  }
  assert.equal(signupSchema.safeParse({ ...values, name: '  ' }).success, false)
  assert.equal(signupSchema.safeParse({ ...values, email: 'invalid' }).success, false)
})

test('one registration and one code request despite rapid submits, with an email-free URL', async () => {
  const h = harness()
  const submit = h.find('form').onSubmit
  const google = h.find('Google').onClick
  await Promise.all([submit(values), submit(values), google()])
  assert.deepEqual(h.calls, [['post', '/auth/signup', values],
    ['post', '/auth/email-verification/request', { email: values.email }]])
  assert.equal(h.resets(), 1)
  assert.deepEqual(h.destinations, ['/verify-email'])
  assert.deepEqual(h.emails, [values.email])
  assert.equal(h.find('form'), undefined)
})

test('failed code delivery preserves the accepted account and retries only the code request', async () => {
  const h = harness()
  h.requests[1].failure = limited('AUTH_RATE_LIMITED')
  await h.find('form').onSubmit(values)
  assert.equal(h.find('form'), undefined)
  const retry = h.find('Button', 'Request another code')
  assert.ok(retry.disabled)
  assert.equal(h.find('Feedback').seconds, 31)
  await retry.onClick()
  assert.equal(h.calls.length, 2)
  assert.equal(h.destinations.length, 0)
  h.requests[1].failure = null
  h.requests[1].error = null
  await h.find('Button', 'Request another code').onClick()
  assert.equal(h.calls.length, 3)
  assert.equal(h.calls[2][1], '/auth/email-verification/request')
  assert.deepEqual(h.destinations, ['/verify-email'])
})

test('unconfirmed responses never advance automatically', async () => {
  for (const index of [0, 1]) {
    const h = harness()
    h.requests[index].result = accepted('sign_in')
    await h.find('form').onSubmit(values)
    assert.equal(h.calls.length, index + 1)
    assert.equal(h.resets(), index)
    assert.equal(h.destinations.length, 0)
    if (index === 1) {
      h.find('Button', 'I already have a code').onClick()
      assert.deepEqual(h.destinations, ['/verify-email'])
    }
  }
})

test('server validation preserves values, focuses only the first error and projects the server message', async () => {
  const h = harness()
  h.requests[0].error = new ApiError({ code: 'VALIDATION_ERROR', status: 422, message: 'Check your details.',
    fieldErrors: { email: ['Email invalid'], name: ['Name required'] } })
  await h.find('form').onSubmit(values)
  assert.deepEqual(h.fields.map(([name, , options]) => [name, options.shouldFocus]), [['name', true], ['email', false]])
  assert.deepEqual(h.toasts[0], ['Check your details.', 'failure'])
  assert.equal(h.resets(), 0)
})

test('the shared limit pauses both signup methods and the email limit leaves Google available', async () => {
  for (const code of ['AUTH_RATE_LIMITED', 'RATE_LIMITED']) {
    const h = harness()
    h.requests[0].error = limited(code)
    assert.ok(h.find('Button').disabled)
    assert.equal(h.find('Google').disabled, code === 'RATE_LIMITED')
    await h.find('form').onSubmit(values)
    assert.equal(h.calls.length, 0)
  }
})

test('the temporary registration handoff clears without browser storage', () => {
  const store = load('stores/verification-ui.ts').useVerificationUi
  store.getState().prepare(values.email)
  assert.equal(store.getState().email, values.email)
  assert.doesNotMatch(JSON.stringify(store.getState()), /password|code|token/)
  store.getState().reset()
  assert.equal(store.getState().email, '')
})

test('verification consumes the handoff and accepts manual email entry after refresh', () => {
  let email = values.email
  const defaults = []
  const ui = sourceLoader({
    react: { useEffect: fn => fn(), useRef: () => ({}), useState: value => [value] },
    'next/navigation': { useRouter: () => ({}) },
    'react-hook-form': { useForm: options => {
      defaults.push(options.defaultValues)
      return { register: name => ({ name }), handleSubmit: fn => fn, formState: { errors: {} } }
    } },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/stores/hooks/use-store-verification': { useStoreVerification: () => ({ email, reset: () => { email = '' } }) },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
    '@/components/ui/input': { Input: 'Input' },
    '../ui/button': { Button: 'Button' },
    '../ui/field': { Field: 'Field', FieldLabel: 'Label', FieldError: 'Error', FieldGroup: 'Group' },
    '../ui/spinner': { Spinner: 'Spinner' },
    './confirmation-code-input': {},
    './verification-actions': {},
  })
  const verify = ui('components/auth/verify-email.tsx').default
  verify({})
  assert.equal(email, '')
  const refreshed = verify({})
  assert.deepEqual(defaults, [{ email: values.email, code: '' }, { email: '', code: '' }])
  assert.equal(findAll(refreshed, node => node.type === 'Input')[0].props.name, 'email')
})
