import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { savedBanner, IMAGE_ID } from './helpers/banner-ui-harness.mjs'

function harness(stage) {
  const calls = [], toasts = [], changes = [], busy = []
  let finished
  const done = new Promise((resolve) => { finished = resolve })
  let index = 0
  const load = sourceLoader({
    react: { useRef: (value) => ({ current: value }) },
    'next/image': { default: 'Image' },
    'react-hook-form': {
      useFormContext: () => ({ control: {}, register: () => ({}), formState: { errors: {} }, setValue: (...args) => changes.push(args) }),
      useWatch: () => savedBanner.images,
    },
    '@/hooks/use-api-request': { useApiRequest: () => {
      const kind = index++ === 0 ? 'authorize' : 'complete'
      return { execute: async (...args) => {
        calls.push(args)
        if (kind === stage) throw new Error(`${kind} failed`)
        return kind === 'authorize'
          ? { data: { media_id: IMAGE_ID, upload_url: 'https://storage.example.com/pending', headers: { 'Content-Type': 'image/webp' } } }
          : { data: { media_id: IMAGE_ID, url: 'https://storage.example.com/new.webp' }, message: 'Validated by API.' }
      } }
    } },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/media/image-dropzone': { ImageDropzone: 'Dropzone' },
    '@/components/ui/field': { Field: 'Field', FieldError: 'FieldError', FieldLabel: 'Label' },
    '@/components/ui/input': { Input: 'Input' },
  })
  const { BannerImage } = load('components/admin/banners/banner-image.tsx')
  const tree = BannerImage({ disabled: false, onBusy: (value) => { busy.push(value); if (!value) finished() } })
  const dropzone = findAll(tree, (node) => node.type === 'Dropzone')[0]
  return { calls, toasts, changes, busy, done, dropzone }
}

for (const stage of ['authorize', 'storage', 'complete', 'success']) {
  test(`banner upload ${stage}: preserves the attached image until validated completion`, async (context) => {
    const h = harness(stage), uploads = []
    context.mock.method(globalThis, 'fetch', async (...args) => {
      uploads.push(args)
      return { ok: stage !== 'storage' }
    })
    const file = { type: 'image/webp', size: 8 * 1024 * 1024 }
    assert.equal(h.dropzone.props.maxSizeMiB, 8)
    h.dropzone.props.onSelect([file])
    h.dropzone.props.onSelect([file]) // Ref prevents a second upload before the next render.
    await h.done
    assert.deepEqual(h.busy, [true, false])
    assert.deepEqual(h.calls[0], ['post', '/admin/media/uploads', { kind: 'banner', content_type: 'image/webp', size: file.size }])
    assert.equal(h.calls.filter(([, path]) => path === '/admin/media/uploads').length, 1)
    assert.equal(h.changes.length, stage === 'success' ? 1 : 0)
    assert.equal(h.calls.some(([method]) => method === 'delete'), false)
    if (stage === 'success') {
      assert.equal(h.changes[0][1][0].alt, savedBanner.images[0].alt)
      assert.equal(h.changes[0][1][0].url, 'https://storage.example.com/new.webp')
      assert.equal(uploads[0][1].body, file)
      assert.deepEqual(h.toasts[0], ['Validated by API.', 'success'])
    }
  })
}

test('oversize and unsupported files fail before authorization', () => {
  const h = harness('success')
  h.dropzone.props.onSelect([{ type: 'image/webp', size: 8 * 1024 * 1024 + 1 }])
  h.dropzone.props.onSelect([{ type: 'text/html', size: 100 }])
  h.dropzone.props.onSelect([{ type: 'image/png', size: 100 }, { type: 'image/png', size: 100 }])
  assert.equal(h.calls.length, 0)
  assert.equal(h.changes.length, 0)
  assert.equal(h.toasts.length, 3)
})
