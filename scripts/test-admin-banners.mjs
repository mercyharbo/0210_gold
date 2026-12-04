import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { bannerUi, savedBanner, BANNER_ID } from './helpers/banner-ui-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]
const settle = () => new Promise((resolve) => setImmediate(resolve))

test('banner validation matches limits, starts inactive and strips read-only upload fields', () => {
  const { bannerFormSchema, bannerFormValues, bannerPayload, filterBanners } = sourceLoader()('lib/validations/admin-banner.ts')
  assert.equal(bannerFormValues().is_active, false)
  const values = bannerFormValues(savedBanner)
  assert.equal(bannerFormSchema.safeParse(values).success, true)
  for (const changes of [{ title: '' }, { title: 'x'.repeat(201) }, { description: 'x'.repeat(5001) },
    { route: '//evil.invalid' }, { route: 'https://evil.invalid' }, { route: '/\\evil' },
    { sort_order: -1 }, { sort_order: 2147483648 }, { images: [] }]) {
    assert.equal(bannerFormSchema.safeParse({ ...values, ...changes }).success, false)
  }
  const payload = bannerPayload(values)
  assert.deepEqual(payload.images[0], { media_id: savedBanner.images[0].media_id, alt: 'Gold jewellery' })
  assert.equal('id' in payload, false)
  assert.equal(filterBanners([savedBanner], 'EVERYDAY', 'inactive').length, 1)
  assert.equal(filterBanners([savedBanner], '', 'active').length, 0)
})

test('admin reads use focused validated keys and banner UI store holds controls only', () => {
  const reads = []
  const load = sourceLoader({ './use-api-read': { useApiRead: (...args) => reads.push(args) } })
  const hooks = load('hooks/use-admin-endpoint.ts')
  hooks.useAdminBanners(); hooks.useAdminBanner(BANNER_ID); hooks.useAdminBanner(null)
  assert.deepEqual(reads.map(([key]) => key), ['/api/admin/banners', `/api/admin/banners/${BANNER_ID}`, null])
  assert.ok(reads[0][1].schema && reads[1][1].schema)
  const { useAdminBannersUi } = load('stores/admin-banners-ui.ts')
  useAdminBannersUi.getState().setSearch('gold')
  useAdminBannersUi.getState().setDeletingId(BANNER_ID)
  useAdminBannersUi.getState().reset()
  assert.equal(useAdminBannersUi.getState().search, '')
  assert.equal(useAdminBannersUi.getState().deletingId, null)
  assert.equal('data' in useAdminBannersUi.getState(), false)
})

test('initial loading is distinct from silent refresh and authorization suppresses retained banners', () => {
  const h = bannerUi(), { BannersClient } = h.load('components/admin/banners/banners-client.tsx')
  h.read.data = undefined; h.read.isLoading = true
  assert.equal(BannersClient().type, 'Loading')
  h.read.data = { data: [savedBanner] }; h.read.isValidating = true
  assert.equal(findAll(BannersClient(), (node) => node.type === 'BannerCard').length, 1)
  h.read.error = { status: 503, message: 'Unavailable.' }
  assert.equal(findAll(BannersClient(), (node) => node.type === 'BannerCard').length, 1)
  h.read.error.status = 403
  assert.equal(findAll(BannersClient(), (node) => node.type === 'BannerCard').length, 0)
})

test('filters stay local and deletion requires confirmation with separate refresh failure', async () => {
  const h = bannerUi(), { BannersClient } = h.load('components/admin/banners/banners-client.tsx')
  const tree = BannersClient()
  assert.equal(find(tree, 'SelectTrigger').props.size, 'md')
  find(tree, 'Input').props.onChange({ target: { value: 'nothing' } })
  assert.equal(findAll(BannersClient(), (node) => node.type === 'BannerCard').length, 0)
  assert.equal(h.calls.length, 0)
  h.state.deletingId = BANNER_ID
  h.failRefresh()
  find(BannersClient(), 'ConfirmDialog').props.onConfirm()
  await settle()
  assert.deepEqual(h.calls[0], ['delete', `/admin/banners/${BANNER_ID}`])
  assert.deepEqual(h.calls[1], ['cache', true, true, false])
  assert.equal(h.state.deletingId, null)
  assert.deepEqual(h.toasts.map(([, tone]) => tone), ['success', 'warning'])
})

test('create and full replacement save directly, preserving failed drafts and first-field errors', async () => {
  for (const existing of [false, true]) {
    const h = bannerUi(), { BannerForm } = h.load('components/admin/banners/banner-form.tsx')
    const values = h.load('lib/validations/admin-banner.ts').bannerFormValues(savedBanner)
    await find(BannerForm({ banner: existing ? savedBanner : undefined }), 'form').props.onSubmit(values)
    assert.equal(h.calls[0][0], existing ? 'put' : 'post')
    assert.equal(h.calls[0][1], existing ? `/admin/banners/${BANNER_ID}` : '/admin/banners')
    assert.equal(h.calls[0][2].images[0].url, undefined)
    assert.equal(h.resets.length, 1)
    assert.equal(h.navigation[0], '/admin/hero-banners')
  }
  const h = bannerUi(), { BannerForm } = h.load('components/admin/banners/banner-form.tsx')
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.failure = new ApiError({ status: 422, message: 'Check destination.', fieldErrors: { route: ['Invalid destination.'] } })
  await find(BannerForm({ banner: savedBanner }), 'form').props.onSubmit(h.load('lib/validations/admin-banner.ts').bannerFormValues(savedBanner))
  assert.equal(h.resets.length, 0)
  assert.equal(h.fieldErrors[0][0], 'route')
  assert.equal(h.fieldErrors[0][2].shouldFocus, true)
  assert.equal(h.navigation.length, 0)
})

test('editor keeps the mounted form during refresh failures and rejects invalid references', () => {
  const h = bannerUi(), { BannerEditor } = h.load('components/admin/banners/banner-editor.tsx')
  h.detail.data = undefined; h.detail.isLoading = true
  assert.equal(BannerEditor({ id: BANNER_ID }).type, 'EditorLoading')
  h.detail.data = { data: savedBanner }; h.detail.isLoading = false
  h.detail.error = { status: 503, message: 'Refresh failed.' }
  assert.equal(findAll(BannerEditor({ id: BANNER_ID }), (node) => node.type === 'BannerForm').length, 1)
  h.detail.error.status = 404
  assert.equal(findAll(BannerEditor({ id: BANNER_ID }), (node) => node.type === 'BannerForm').length, 0)
  BannerEditor({ id: 'bad-reference' })
  assert.deepEqual(h.calls.at(-1), ['detail-key', null])
})
