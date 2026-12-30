import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { savedBanner, IMAGE_ID } from './helpers/banner-ui-harness.mjs'

const previous = globalThis.XMLHttpRequest
test.afterEach(() => {
  if (previous) globalThis.XMLHttpRequest = previous
  else delete globalThis.XMLHttpRequest
})

function harness(stage, kind = 'banner', count = 1) {
  const progress = [], uploads = [], ref = {}
  const images = structuredClone(savedBanner.images)
  globalThis.XMLHttpRequest = class {
    upload = {}
    headers = {}
    open(method, url) { this.method = method; this.url = url }
    setRequestHeader(name, value) { this.headers[name] = value }
    abort() { this.onabort(); this.onloadend() }
    send(file) {
      this.file = file
      uploads.push(this)
      this.upload.onprogress({ lengthComputable: true, loaded: 3, total: 4 })
      this.status = stage === 'storage' ? 403 : 200
      this.onload()
      this.onloadend()
    }
  }

  const calls = [], toasts = [], changes = [], busy = []
  let finished
  const done = new Promise((resolve) => { finished = resolve })
  let index = 0
  const load = sourceLoader({
    react: {
      useRef: (value) => ({ current: value }),
      useEffect: () => {},
      useImperativeHandle: (ref, get) => { ref.current = get() },
      useState: () => [undefined, value => progress.push(value)],
    },
    'next/image': { default: 'Image' },
    'react-hook-form': {
      useFormContext: () => ({ control: {}, getValues: () => images, register: () => ({}), formState: { errors: {} }, setValue: (...args) => changes.push(args) }),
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
  const { CatalogImageUpload } = load('components/admin/media/catalog-image-upload.tsx')
  const field = findAll(tree, node => node.type === CatalogImageUpload)[0]
  const upload = CatalogImageUpload({ ...field.props, ref, kind, count })
  const dropzone = findAll(upload, node => node.type === 'Dropzone')[0]
  return { calls, toasts, changes, busy, done, dropzone, progress, uploads, images, ref }
}

for (const stage of ['authorize', 'storage', 'complete', 'success']) {
  test(`banner upload ${stage}: preserves the attached image until validated completion`, async () => {
    const h = harness(stage)
    const file = { type: 'image/webp', size: 8 * 1024 * 1024 }
    assert.equal(h.dropzone.props.maxSizeMiB, 8)
    h.dropzone.props.onSelect([file])
    h.dropzone.props.onSelect([file]) // Ref prevents a second upload before the next render.
    h.images[0].alt = 'Edited during upload'
    await h.done
    assert.deepEqual(h.busy, [true, false])
    assert.deepEqual(h.calls[0], ['post', '/admin/media/uploads', { kind: 'banner', content_type: 'image/webp', size: file.size }])
    assert.equal(h.calls.filter(([, path]) => path === '/admin/media/uploads').length, 1)
    assert.equal(h.changes.length, stage === 'success' ? 1 : 0)
    assert.equal(h.calls.some(([method]) => method === 'delete'), false)
    if (stage === 'success') {
      assert.equal(h.changes[0][1][0].alt, 'Edited during upload')
      assert.equal(h.changes[0][1][0].url, 'https://storage.example.com/new.webp')
      assert.equal(h.uploads[0].file, file)
      assert.equal(h.uploads[0].method, 'PUT')
      assert.equal(h.uploads[0].url, 'https://storage.example.com/pending')
      assert.deepEqual(h.uploads[0].headers, { 'Content-Type': 'image/webp' })
      assert.deepEqual(h.progress.map(item => item?.stage), ['Preparing', 'Uploading', 'Uploading', 'Validating', undefined])
      assert.equal(h.progress[2].percent, 75)
      assert.equal(h.calls[1][1], '/admin/media/' + IMAGE_ID + '/complete')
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

const file = name => ({ type: 'image/png', size: 100, name })

test('product additions queue in order and reserve slots until validated', async () => {
  const h = harness('success', 'product', 6)
  h.dropzone.props.onSelect([file('first')])
  h.dropzone.props.onSelect([file('second')])
  h.dropzone.props.onSelect([file('overflow')])
  await h.done
  assert.deepEqual(h.busy, [true, false])
  assert.deepEqual(h.uploads.map(item => item.file.name), ['first', 'second'])
  assert.deepEqual(h.progress.filter(item => item?.percent).map(item => item.index), [1, 2])
  assert.equal(h.changes.length, 2)
  assert.match(h.toasts[0][0], /at most 8/)
})

test('the latest category selection supersedes an unfinished replacement', async () => {
  const h = harness('success', 'category')
  h.dropzone.props.onSelect([file('first')])
  h.dropzone.props.onSelect([file('second')])
  await h.done
  assert.deepEqual(h.busy, [true, false])
  assert.deepEqual(h.uploads.map(item => item.file.name), ['second'])
  assert.equal(h.changes.length, 1)
})

test('removing a product image cancels its pending replacement', async () => {
  const h = harness('success', 'product')
  h.ref.current.replace([file('replacement')], 'old')
  h.ref.current.cancel('old')
  await h.done
  assert.equal(h.changes.length, 0)
  assert.deepEqual(h.busy, [true, false])
  assert.equal(h.calls.at(-1)[0], 'delete')
})
