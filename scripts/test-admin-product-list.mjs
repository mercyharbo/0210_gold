import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { useAdminProductsUi } = load('stores/admin-products-ui.ts')
const { productPermissions, productListPending } = load('lib/products/admin-list.ts')
const { adminProductsQuery } = load('lib/products/admin-query.ts')
const { countActiveProductFilters } = load('lib/validations/admin-product-filters.ts')

test('invalid range drafts cannot broaden the applied query or change the count', () => {
  const state = useAdminProductsUi.getState
  const ranges = { minPrice: '10', maxPrice: '20', stockMin: '', stockMax: '' }
  assert.equal(state().applyRanges(ranges), true)
  state().setPage(3)
  const before = adminProductsQuery(state())
  assert.equal(state().applyRanges({ ...ranges, maxPrice: '1' }), false)
  assert.equal(state().applyRanges({ ...ranges, stockMax: '-1' }), false)
  assert.equal(adminProductsQuery(state()), before)
  assert.equal(countActiveProductFilters(state()), 1)
  assert.equal(state().applyRanges({ ...ranges, stockMax: '0' }), true)
  assert.equal(state().page, 1)
  state().setFilter('search', ' 0210-rg ')
  const params = new URLSearchParams(adminProductsQuery(state()))
  assert.equal(params.get('q'), '0210-rg')
  assert.equal(params.get('stock_max'), '0')
  state().reset()
})

test('list actions respect independent write permissions and fail closed', () => {
  const none = { create: false, edit: false, delete: false }
  assert.deepEqual(productPermissions(), none)
  assert.deepEqual(productPermissions({ role: 'admin', permissions: ['products.view'] }), none)
  for (const action of Object.keys(none)) {
    const permissions = ['products.view', 'products.' + action]
    assert.deepEqual(productPermissions({ role: 'admin', permissions }), { ...none, [action]: true })
  }
  assert.deepEqual(productPermissions({ role: 'super_admin' }), { create: true, edit: true, delete: true })
})

test('actions remain blocked during debounce, reads and refreshes', () => {
  assert.equal(productListPending('next', 'old', false, false), true)
  assert.equal(productListPending(null, null, false, false), true)
  assert.equal(productListPending('q', 'q', true, false), true)
  assert.equal(productListPending('q', 'q', false, true), true)
  assert.equal(productListPending('q', 'q', false, false), false)
})

test('supplier-backed availability and recorded stock presentation match business rules', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { formatRecordedStock, ProductAvailability } = load('components/admin/products/product-availability.tsx')

  assert.equal(formatRecordedStock({ availability_mode: 'owned_stock', stock: 12 }), '12 pieces')
  assert.equal(formatRecordedStock({ availability_mode: 'owned_stock', stock: 1 }), '1 piece')
  assert.equal(formatRecordedStock({ availability_mode: 'owned_stock', stock: 0 }), '0 pieces')
  assert.equal(formatRecordedStock({ availability_mode: 'supplier', stock: 0 }), '—')
  assert.equal(formatRecordedStock({ availability_mode: 'supplier', stock: 3 }), '3 pieces')

  const supplierAvailable = renderToStaticMarkup(ProductAvailability({ product: { availability_mode: 'supplier', supplier_available: true } }))
  assert.match(supplierAvailable, /Supplier-backed/)
  assert.match(supplierAvailable, /Available/)

  const supplierUnavailable = renderToStaticMarkup(ProductAvailability({ product: { availability_mode: 'supplier', supplier_available: false } }))
  assert.match(supplierUnavailable, /Supplier-backed/)
  assert.match(supplierUnavailable, /Unavailable/)

  const owned = renderToStaticMarkup(ProductAvailability({ product: { availability_mode: 'owned_stock', supplier_available: false } }))
  assert.match(owned, /Owned stock/)
})

test('a failed list read hides retained rows and offers retry without creation controls', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { createElement } = await import('react')
  const empty = () => null
  const read = { data: { data: { items: [{ id: 'retained' }], total: 1, page_size: 24 } } }
  const access = { role: 'admin', permissions: ['products.view'] }
  const render = sourceLoader({
    'next/link': { default: 'a' },
    'lucide-react': { Plus: empty },
    'swr': { useSWRConfig: () => ({}) },
    '@/components/admin/admin-page-header': { AdminPageHeader: empty },
    '@/components/admin/confirm-dialog': { ConfirmDialog: empty },
    '@/components/ui/button': { Button: ({ children }) => children },
    '@/components/ui/api-feedback': { ApiFeedback: ({ message, onRetry }) => onRetry && message },
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => ({ data: { data: access } }), useAdminProducts: () => read },
    '@/hooks/use-debounced-value': { useDebouncedValue: value => value },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/stores/hooks/use-admin-product-filters': { useStoreAdminProductFilters: useAdminProductsUi.getState },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
    '@/lib/catalog/cache': {},
    './product-filters': { ProductFilters: empty },
    './products-loading': { ProductsLoading: empty },
    './products-table': { ProductsTable: ({ products }) => products[0].id },
  })
  const { ProductsClient } = render('components/admin/products/products-client.tsx')
  const page = () => renderToStaticMarkup(createElement(ProductsClient))
  assert.match(page(), /retained/)
  assert.doesNotMatch(page(), /Add product/)
  read.error = { message: 'Refresh failed' }
  assert.match(page(), /Refresh failed/)
  assert.doesNotMatch(page(), /retained/)
  access.permissions.push('products.create')
  assert.match(page(), /Add product/)
})
