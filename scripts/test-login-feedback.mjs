import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { proxyBackendRequest } = load('lib/api/backend-proxy.ts')
const { ApiError, apiRequest } = load('lib/api/client.ts')
const { remainingSeconds } = load('hooks/use-retry-seconds.ts')
const { LoginFeedback } = load('components/auth/login-feedback.tsx')
const error = { code: 'AUTH_RATE_LIMITED', message: 'Too many attempts. Please wait before trying again.' }

test('login proxy and client preserve numeric server delays on 429 only', async t => {
  process.env.BACKEND_URL = 'http://backend.invalid:8000'
  const request = new Request('http://localhost:4100/api/auth/login', {
    method: 'POST', headers: { Origin: 'http://localhost:4100' },
  })
  let status = 429
  let header
  const mock = t.mock.method(globalThis, 'fetch', async url => {
    if (typeof url === 'string') return proxyBackendRequest(request.clone(), 'POST', '/v1/auth/login')
    return Response.json({ success: false, status, error }, { status, headers: header ? { 'Retry-After': header } : {} })
  })
  for (const value of ['42', '600', '0', '-1', '1.5', '10 seconds', '99999999999999', undefined]) {
    header = value
    await assert.rejects(apiRequest('post', '/auth/login'), failure => {
      assert.equal(failure.message, error.message)
      assert.equal(failure.retryAfterSeconds, ['42', '600'].includes(value) ? Number(value) : undefined)
      return true
    })
  }
  status = 401
  header = '60'
  await assert.rejects(apiRequest('post', '/auth/login'), failure => failure.retryAt === undefined)
  assert.equal(mock.mock.callCount(), 18)
})

test('a deadline survives delayed ticks and never invents a provider delay', () => {
  const failure = new ApiError({ ...error, status: 429, retryAfter: '62' })
  assert.equal(remainingSeconds(failure, 0), 62)
  assert.equal(remainingSeconds(failure, failure.retryAt - 10), 1)
  assert.equal(remainingSeconds(failure, failure.retryAt + 9000), 0)
  assert.match(JSON.stringify(LoginFeedback({ error: failure, seconds: 62 })), /1:02/)
  assert.match(JSON.stringify(LoginFeedback({ error: failure, seconds: 0 })), /try signing in again/)
  const provider = new ApiError({ ...error, status: 429 })
  const view = JSON.stringify(LoginFeedback({ error: provider, seconds: 0 }))
  assert.match(view, /Too many attempts/)
  assert.doesNotMatch(view, /timer/)
})

test('a failed CSRF refresh stops the write even with a previous token in cache', async () => {
  let writes = 0
  const failure = new ApiError({ ...error, code: 'RATE_LIMITED', status: 429, retryAfter: '20' })
  const ui = sourceLoader({
    react: { useState: initial => [initial, () => {}], useCallback: fn => fn, useRef: current => ({ current }) },
    swr: { useSWRConfig: () => ({ cache: new Map([['csrf', { error: failure }]]) }) },
    './use-auth-endpoint': { authCsrfKey: 'csrf', useAuthCsrf: () => ({
      mutate: async () => ({ data: { csrf_token: 'stale' } }),
    }) },
    '@/lib/api/client': { ApiError, apiRequest: async () => { writes++ } },
  })
  const request = ui('hooks/use-api-request.ts').useApiRequest()
  await assert.rejects(request.execute('post', '/auth/login'), reason => reason === failure)
  assert.equal(writes, 0)
})

function formHarness(passwordError, googleError) {
  const calls = [], fields = [], focus = []
  const requests = [passwordError, googleError].map(failure => ({
    error: failure,
    execute: async (...args) => {
      calls.push(args)
      throw failure
    },
  }))
  const ui = sourceLoader({
    react: { useState: value => [value, () => {}], useRef: current => ({ current }), useEffect: () => {} },
    'react-hook-form': { useForm: () => ({
      register: () => ({}), formState: { errors: {} }, handleSubmit: fn => fn,
      setError: (...args) => fields.push(args), setFocus: name => focus.push(name),
    }) },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => requests.shift() },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: () => {} }) },
    '@/lib/api/client': { ApiError },
    '@/lib/auth/client-session': {},
    '@/components/auth/password-input': { PasswordInput: 'Password' },
    '@/components/auth/google-button': { GoogleButton: 'Google' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/field': { Field: 'Field', FieldError: 'Error', FieldGroup: 'Group', FieldLabel: 'Label' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/spinner': { Spinner: 'Spinner' },
    'next/link': { default: 'Link' },
  })
  const view = ui('components/auth/login-form.tsx').LoginForm()
  const find = type => findAll(view, node => node.type === type)[0].props
  return { calls, fields, focus, find }
}

test('method-specific and shared pauses guard clicks and keyboard submissions', async () => {
  for (const code of ['RATE_LIMITED', 'AUTH_RATE_LIMITED']) {
    const failure = new ApiError({ ...error, code, status: 429, retryAfter: '45' })
    const h = formHarness(failure, null)
    assert.equal(h.find('Button').disabled, true)
    assert.equal(h.find('Google').disabled, code === 'RATE_LIMITED')
    await h.find('form').onSubmit({})
    assert.equal(h.calls.length, 0)
    const google = formHarness(null, failure)
    await google.find('Google').onClick()
    assert.equal(google.calls.length, 0)
    assert.equal(google.find('Button').disabled, code === 'RATE_LIMITED')
  }
})

test('inline errors focus the first invalid field and unchanged credentials reach the request', async () => {
  const failure = new ApiError({ code: 'VALIDATION_ERROR', status: 422, message: 'Check these fields.',
    fieldErrors: { password: ['Required'], email: ['Invalid email'] } })
  const h = formHarness(failure, null)
  const values = { email: 'test@example.invalid', password: ' example ' }
  await h.find('form').onSubmit(values)
  assert.deepEqual(h.calls, [['post', '/auth/login', values]])
  assert.deepEqual(h.focus, ['email'])
  assert.equal(h.fields.length, 2)
})

test('login callback feedback only displays known messages and clears the query', () => {
  for (const [param, expected] of [['error=google_sign_in', /Google sign-in/], ['error=unknown', /could not finish/],
    ['message=unknown', /^$/], ['message=Signed+out+successfully.', /Signed out/]]) {
    const messages = [], paths = []
    const ui = sourceLoader({
      react: { useEffect: fn => fn(), useRef: current => ({ current }) },
      'next/navigation': { usePathname: () => '/login', useRouter: () => ({ replace: path => paths.push(path) }),
        useSearchParams: () => new URLSearchParams(param) },
      '@/stores/hooks/use-toast': { useToastStore: () => text => messages.push(text) },
    })
    ui('components/query-param-toast.tsx').QueryParamToast()
    assert.match(messages.join(''), expected)
    assert.deepEqual(paths, ['/login'])
  }
})
