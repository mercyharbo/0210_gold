import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/profile-address-harness.mjs'

const profile = {
  id: 'account-a', email: 'test@example.invalid', name: 'Ada James', role: 'customer',
  first_name: 'Ada', last_name: 'James', phone: null,
  created_at: '2026-12-30T10:00:00Z', updated_at: '2026-12-30T10:00:00Z',
}
const values = { first_name: 'Ada', last_name: '', phone: '+2348012345678' }

function mount() {
  const writes = [], resets = [], reads = [], messages = [], errors = []
  const cache = { data: { data: profile } }
  const request = {
    execute: async (...args) => {
      writes.push(args)
      return { success: true, status: 200, data: { ...profile, ...args[2] }, message: 'Contact saved.' }
    },
  }
  const form = {
    register: () => ({}), handleSubmit: (submit) => submit,
    reset: (fields) => resets.push(fields), setError: (...args) => errors.push(args),
    setFocus: (name) => errors.push(name), formState: { dirtyFields: { phone: true }, errors: {} },
  }
  const load = sourceLoader({
    swr: { useSWRConfig: () => ({ cache: { get: () => cache } }) },
    'react-hook-form': { useForm: () => form },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-account-endpoint': {
      accountProfileKey: 'profile',
      useAccountProfile: () => ({ mutate: async (...args) => {
        reads.push(args)
        if (!args.length && cache.failRefresh) cache.error = new Error('Offline')
      } }),
    },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => messages.push(args) }) },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/field': {
      Field: 'Field', FieldGroup: 'FieldGroup', FieldLabel: 'FieldLabel',
      FieldError: 'FieldError', FieldDescription: 'FieldDescription',
    },
    './profile-form-actions': { ProfileFormActions: 'Actions' },
  })
  const { ProfileInformationCard } = load('components/profile/profile-information-card.tsx')
  const render = (readUnavailable = false) => ProfileInformationCard({ profile, readUnavailable })
  const submit = (fields = values, blocked = false) =>
    findAll(render(blocked), (node) => node.type === 'form')[0].props.onSubmit(fields)
  return { cache, load, request, render, submit, messages, reads, writes, resets, errors }
}

test('only changed contact fields are sent and the accepted snapshot precedes the refresh', async () => {
  const h = mount()
  h.cache.failRefresh = true
  await h.submit({ ...values, email: 'other@example.invalid', role: 'admin' })
  assert.deepEqual(h.writes, [['patch', '/account/profile', { last_name: null, phone: values.phone }]])
  assert.deepEqual(h.resets, [values])
  assert.deepEqual(h.reads[0][1], { revalidate: false })
  assert.equal(h.reads[0][0].data.phone, values.phone)
  assert.deepEqual(h.reads[1], [])
  assert.deepEqual(h.messages[0], ['Contact saved.', 'success'])
  assert.equal(h.messages[1][1], 'warning')
})

test('discard, unchanged input and read errors do not submit a patch', async () => {
  const h = mount()
  const tree = h.render()
  assert.ok(findAll(tree, (node) => node.props?.id === 'profile-email')[0].props.readOnly)
  findAll(tree, (node) => node.type === 'Actions')[0].props.onDiscard()
  assert.deepEqual(h.resets[0], { first_name: 'Ada', last_name: 'James', phone: '' })
  await h.submit({ ...h.resets[0], first_name: ' Ada ' })
  await h.submit(values, true)
  assert.equal(h.writes.length, 0)
})

test('mismatched or invalid responses never replace the draft or the current account', async () => {
  for (const data of [undefined, { ...profile, id: 'other' }]) {
    const h = mount()
    h.request.execute = async () => ({ success: true, data })
    await h.submit()
    assert.equal(h.messages[0][1], 'failure')
    assert.equal(h.resets.length, 0)
    assert.equal(h.reads.length, 0)
  }
  const late = mount()
  late.cache.data = { data: { id: 'other' } }
  await late.submit()
  assert.equal(late.reads.length, 0)
})

test('server validation preserves edits and focuses the first rejected field', async () => {
  const h = mount()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.execute = async () => {
    throw new ApiError({ status: 422, code: 'INVALID', message: 'Check phone.', fieldErrors: { phone: ['Invalid number'] } })
  }
  await h.submit()
  assert.deepEqual(h.messages, [['Check phone.', 'failure']])
  assert.deepEqual(h.errors, [['phone', { message: 'Invalid number' }], 'phone'])
  assert.equal(h.resets.length, 0)
})
