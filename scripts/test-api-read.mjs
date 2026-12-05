import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import test from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const loaded = new Map()
const reads = []
let readResult = {}
const swr = (key, fetcher, options) => { reads.push({ key, fetcher, options }); return readResult }
function load(file) {
  const resolved = path.resolve(file)
  if (loaded.has(resolved)) return loaded.get(resolved)
  const source = ts.transpileModule(fs.readFileSync(resolved, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const compiled = { exports: {} }
  const localRequire = (name) => name === 'server-only' ? {} : name === 'next/navigation' ?
    { unstable_rethrow: (error) => { if (error?.digest?.startsWith('NEXT_')) throw error } } :
    name === 'react' ? { useCallback: (callback) => callback, cache: (callback) => callback } : name === 'swr' ? swr :
    name.startsWith('@/') ? load(`${name.slice(2)}.ts`) : name.startsWith('.') ?
      load(path.resolve(path.dirname(resolved), `${name}.ts`)) : require(name)
  new Function('require', 'module', 'exports', source)(localRequire, compiled, compiled.exports)
  loaded.set(resolved, compiled.exports)
  return compiled.exports
}
const { apiFetcher, ApiError } = load('lib/api/client.ts')
const { accountProfileSchema } = load('lib/validations/account-profile.ts')
const profile = { id: 'identity_fixture', email: 'ada@example.com', name: 'Ada James', first_name: 'Ada',
  last_name: 'James', phone: null, role: 'customer', created_at: '2026-11-18T12:00:00Z', updated_at: '2026-11-23T12:00:00Z' }

test('one fetcher preserves the envelope, credentials and validated profile data', async (t) => {
  const body = { success: true, status: 200, message: 'Loaded.', data: profile }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/account/profile')
    assert.equal(options.method, 'GET')
    assert.equal(options.credentials, 'include')
    return Response.json(body)
  })
  assert.deepEqual(await apiFetcher('/api/account/profile', accountProfileSchema), body)
})

test('one fetcher preserves server error details', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: false, status: 422,
    error: { code: 'VALIDATION_ERROR', message: 'Check your details.', fieldErrors: { phone: ['Invalid phone.'] } },
  }, { status: 422 }))
  await assert.rejects(apiFetcher('/api/account/profile'), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.message, 'Check your details.')
    assert.deepEqual(error.fieldErrors, { phone: ['Invalid phone.'] })
    return true
  })
})

test('malformed profile data produces a sanitized typed failure', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, status: 200, data: { private: 'do not echo' } }))
  await assert.rejects(apiFetcher('/api/account/profile', accountProfileSchema), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 502)
    assert.equal(error.code, 'INVALID_API_RESPONSE')
    assert.equal(error.message.includes('do not echo'), false)
    return true
  })
})

test('shared read supports null keys, initial data and per-feature SWR options', () => {
  const { useApiRead } = load('hooks/use-api-read.ts')
  readResult = { data: { success: true, status: 200, data: [] }, mutate: () => {} }
  assert.equal(useApiRead(null, { initialData: [], revalidateOnFocus: false }), readResult)
  const read = reads.at(-1)
  assert.equal(read.key, null)
  assert.equal(read.options.revalidateOnFocus, false)
  assert.deepEqual(read.options.fallbackData, { success: true, status: 200, data: [] })
})

test('home fallback and profile keys stay stable; identity and admin policies stay separate', () => {
  const home = load('hooks/use-home-endpoint.ts')
  home.useHomeCollections([])
  assert.equal(reads.at(-1).key, '/api/catalog/categories')
  assert.equal(reads.at(-1).options.shouldRetryOnError, false)
  home.useHomeProducts('arrivals')
  assert.equal(reads.at(-1).key, '/api/catalog/products?sort=newest&page=1&page_size=8')
  home.useHomeProducts('necklaces', { items: [], total: 0, page: 1, page_size: 4 })
  assert.equal(reads.at(-1).key, '/api/catalog/products?category=necklaces&label=featured&sort=newest&page=1&page_size=4')
  assert.equal(reads.at(-1).options.fallbackData.data.page_size, 4)
  home.useHomeProducts('featured')
  assert.equal(reads.at(-1).key, '/api/catalog/products?exclude_category=necklaces&label=featured&sort=newest&page=1&page_size=4')
  const account = load('hooks/use-account-endpoint.ts')
  account.useAccountProfile()
  assert.equal(reads.at(-1).key, '/api/account/profile')
  load('hooks/use-user-endpoint.ts').useCurrentProfile()
  const identity = reads.at(-1)
  assert.equal(identity.key, '/api/identity/me')
  assert.equal(identity.options.shouldRetryOnError({ status: 401 }), false)
  assert.equal(identity.options.shouldRetryOnError({ status: 503 }), true)
  assert.equal(identity.options.errorRetryCount, 2)
  const admin = load('hooks/use-admin-endpoint.ts')
  admin.useAdminCheck(false)
  assert.equal(reads.at(-1).key, null)
  admin.useAdminCategories()
  assert.equal(reads.at(-1).key, '/api/admin/categories')
  admin.useAdminCategory('00000000-0000-4000-8000-000000000001')
  assert.equal(reads.at(-1).key, '/api/admin/categories/00000000-0000-4000-8000-000000000001')
  admin.useAdminCategory(null)
  assert.equal(reads.at(-1).key, null)
})

test('home collections split at four without repeats, mutate no data and preserve tied ordering', () => {
  const { selectHomeCollections } = load('lib/catalog/home-collections.ts')
  for (const count of [0, 1, 2, 3, 4, 7]) {
    const categories = Array.from({ length: count }, (_, index) => ({
      id: String(index), is_active: true, is_featured: true, featured_sort_order: index,
    }))
    const first = selectHomeCollections(categories, 0)
    const second = selectHomeCollections(categories, 2)
    assert.equal(first.length, Math.min(count, 2))
    assert.equal(second.length, Math.min(Math.max(count - 2, 0), 2))
    assert.equal(new Set([...first, ...second].map((category) => category.id)).size, Math.min(count, 4))
  }
  const categories = [
    { id: 'later', is_active: true, is_featured: true, featured_sort_order: 2 },
    { id: 'first', is_active: true, is_featured: true, featured_sort_order: 1 },
    { id: 'tie', is_active: true, is_featured: true, featured_sort_order: 1 },
    { id: 'hidden', is_active: false, is_featured: true, featured_sort_order: 0 },
    { id: 'ordinary', is_active: true, is_featured: false, featured_sort_order: 0 },
  ]
  assert.deepEqual(selectHomeCollections(categories, 0).map(({ id }) => id), ['first', 'tie'])
  assert.deepEqual(selectHomeCollections(categories, 2).map(({ id }) => id), ['later'])
  assert.equal(categories[0].id, 'later')
})

test('CSRF remains on-demand and profile schema validation uses the shared fetcher', async (t) => {
  load('hooks/use-auth-endpoint.ts').useAuthCsrf()
  assert.equal(reads.at(-1).key, '/api/auth/csrf')
  for (const option of ['revalidateOnMount', 'revalidateOnFocus', 'revalidateOnReconnect', 'shouldRetryOnError']) {
    assert.equal(reads.at(-1).options[option], false)
  }
  load('hooks/use-account-endpoint.ts').useAccountProfile()
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, status: 200, data: profile }))
  assert.deepEqual((await reads.at(-1).fetcher('/api/account/profile')).data, profile)
  load('hooks/use-admin-endpoint.ts').useAdminCheck(true)
  assert.equal(reads.at(-1).key, '/api/admin/auth-check')
  assert.deepEqual((await reads.at(-1).fetcher('/api/admin/auth-check')).data, profile)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, status: 200, data: { name: 'Malformed' } }))
  await assert.rejects(reads.at(-1).fetcher('/api/admin/auth-check'), ApiError)
})

test('location adapters retain their public shapes, conditional reads and encoded keys', () => {
  const locations = load('hooks/use-location-options.ts')
  const options = [{ name: 'Nigeria' }]
  readResult = { data: { success: true, status: 200, data: options }, isLoading: false, error: undefined }
  assert.equal(locations.useCountries().countries, options)
  assert.equal(reads.at(-1).key, '/api/countries')
  assert.equal(locations.useStates().loading, false)
  assert.equal(reads.at(-1).key, null)
  assert.equal(locations.useCities('Nigeria', 'Akwa Ibom').cities, options)
  assert.equal(reads.at(-1).key, '/api/cities?country=Nigeria&state=Akwa%20Ibom')
  readResult = { isLoading: true }
  assert.deepEqual(locations.useStates().states, [])
  assert.equal(locations.useStates().loading, false)
})

test('address dialog location reads are conditional while checkout defaults remain enabled', async (t) => {
  const locations = load('hooks/use-location-options.ts')
  locations.useNigeriaStates(false)
  assert.equal(reads.at(-1).key, null)
  locations.useNigeriaStates()
  assert.equal(reads.at(-1).key, '/api/locations/states')
  locations.useNigeriaLocalAreas('Akwa Ibom', false)
  assert.equal(reads.at(-1).key, null)
  locations.useNigeriaLocalAreas('Akwa Ibom')
  assert.equal(reads.at(-1).key, '/api/locations/local-areas?state=Akwa%20Ibom')
  locations.useNigeriaLocalAreas('')
  assert.equal(reads.at(-1).key, null)
  load('hooks/use-account-endpoint.ts').useAccountAddresses()
  assert.equal(reads.at(-1).key, '/api/account/addresses')
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, status: 200, data: { items: [] } }))
  await assert.rejects(reads.at(-1).fetcher('/api/account/addresses'), ApiError)
  load('hooks/use-account-endpoint.ts').useAccountAddresses(false)
  assert.equal(reads.at(-1).key, null)
})

test('order history has paginated keys and owned details remain conditional and validated', async (t) => {
  load('hooks/use-account-endpoint.ts').useAccountOrders(2)
  assert.equal(reads.at(-1).key, '/api/orders?page=2&page_size=24')
  assert.equal(reads.at(-1).options.shouldRetryOnError, false)
  const commerce = load('hooks/use-commerce-endpoint.ts')
  commerce.useCheckoutOrder(null, 'signed_in')
  assert.equal(reads.at(-1).key, null)
  commerce.useCheckoutOrder('order/id', 'signed_in')
  assert.equal(reads.at(-1).key, '/api/orders/order%2Fid?checkout_type=signed_in')
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, status: 200, data: { id: 'malformed' } }))
  await assert.rejects(reads.at(-1).fetcher(reads.at(-1).key), ApiError)
})


test('homepage preloads match every SWR key and preserve failed reads as unavailable', async (t) => {
  const previousOrigin = process.env.BACKEND_URL
  process.env.BACKEND_URL = 'https://backend.example.invalid'
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = url.pathname + url.search
    requests.push(endpoint)
    assert.equal(url.origin, 'https://backend.example.invalid')
    assert.equal(options.cache, 'no-store')
    if (endpoint === '/v1/catalog/categories') return Response.json({ success: false,
      error: { message: 'Catalog unavailable.' } }, { status: 503 })
    return Response.json({ success: true, status: 200, data: { endpoint } })
  })
  try {
    const { readHomeContent } = load('lib/catalog/home.ts')
    const initial = await readHomeContent()
    assert.equal(initial.categories, undefined)
    assert.equal(requests.length, 5)
    assert.deepEqual(initial.banners, { endpoint: '/v1/catalog/banners' })
    const home = load('hooks/use-home-endpoint.ts')
    for (const [section, field] of [['arrivals', 'products'], ['necklaces', 'necklaces'], ['featured', 'featuredProducts']]) {
      home.useHomeProducts(section, initial[field])
      const read = reads.at(-1)
      assert.equal(initial[field].endpoint, read.key.replace('/api/', '/v1/'))
      assert.deepEqual(read.options.fallbackData.data, initial[field])
    }
  } finally {
    if (previousOrigin === undefined) delete process.env.BACKEND_URL
    else process.env.BACKEND_URL = previousOrigin
  }
})
