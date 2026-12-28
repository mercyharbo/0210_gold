import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { adminReadUi, filterUi } from './helpers/admin-loading-harness.mjs'

function text(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node !== 'object') return String(node)
  return Array.isArray(node) ? node.map(text).join(' ') : text(node.props?.children)
}

test('product filters use a labeled sheet with live controls, reset and accessible close', () => {
  const ui = filterUi()
  ui.state.page = 4
  let tree = ui.render()
  assert.equal(findAll(tree, (node) => node.type === 'Sheet').length, 1)
  assert.match(text(tree), /Filter products/)
  assert.match(text(tree), /Valid changes update the product list automatically/)
  assert.equal(findAll(tree, (node) => node.type === 'SheetClose')[0].props.asChild, true)
  const controls = findAll(tree, (node) => typeof node.type === 'function' && node.props.name)
  assert.deepEqual(controls.map((node) => node.props.name), ['category', 'status', 'label', 'availability', 'sort'])
  const category = controls[0].type(controls[0].props)
  assert.equal(findAll(category, (node) => node.type === 'FieldLabel')[0].props.htmlFor, 'product-filter-category')
  findAll(category, (node) => node.type === 'Select')[0].props.onValueChange('necklaces')
  assert.equal(ui.state.category, 'necklaces')
  assert.equal(ui.state.page, 1)
  tree = ui.render()
  assert.match(text(tree), /Filters\s+\(1\)/)
  const search = findAll(tree, (node) => node.type === 'Input')[0]
  search.props.onChange({ target: { value: 'gold' } })
  assert.equal(ui.state.search, 'gold')
  findAll(tree, (node) => node.type === 'Button' && text(node).includes('Reset filters'))[0].props.onClick()
  assert.equal(ui.state.category, '')
  assert.equal(ui.state.search, '')
  assert.equal(ui.state.sort, 'newest')
})

test('category option loading is a skeleton and category failures retain retry', async () => {
  const ui = filterUi()
  ui.categories.data = undefined
  ui.categories.isLoading = true
  assert.equal(findAll(ui.render(), (node) => node.type === 'Skeleton').length, 1)
  ui.categories.isLoading = false
  ui.categories.error = { message: 'Category service unavailable.' }
  const feedback = findAll(ui.render(), (node) => node.type === 'ApiFeedback')[0]
  assert.equal(feedback.props.message, 'Category service unavailable.')
  await feedback.props.onRetry()
  assert.equal(ui.retries(), 1)
})

test('initial product and category list reads use matching skeletons, refreshes retain tables', () => {
  const ui = adminReadUi()
  const { ProductsClient } = ui.load('components/admin/products/products-client.tsx')
  const { CategoriesClient } = ui.load('components/admin/categories/categories-client.tsx')
  assert.equal(ProductsClient().type, 'ProductsLoading')
  assert.equal(CategoriesClient().type, 'CategoriesLoading')
  ui.product.data = { data: { items: [], total: 0 } }
  ui.categories.data = { data: [] }
  assert.equal(findAll(ProductsClient(), (node) => node.type === 'ProductsTable').length, 1)
  assert.equal(findAll(CategoriesClient(), (node) => node.type === 'CategoriesTable').length, 1)
})

test('editor skeletons protect initial reads and do not replace loaded forms during refresh failure', () => {
  const ui = adminReadUi()
  const { ProductEditor } = ui.load('components/admin/products/product-editor.tsx')
  const { CategoryEditor } = ui.load('components/admin/categories/category-editor.tsx')
  assert.equal(ProductEditor({ id: 'product' }).type, 'ProductEditorLoading')
  assert.equal(CategoryEditor({ id: 'category' }).type, 'CategoryEditorLoading')
  ui.categories.data = { data: [] }
  ui.product.data = { data: { id: 'product' } }
  ui.category.data = { data: { id: 'category' } }
  ui.product.error = ui.category.error = { status: 503, message: 'Read unavailable.' }
  assert.equal(findAll(ProductEditor({ id: 'product' }), (node) => node.type === 'ProductForm').length, 1)
  assert.equal(findAll(CategoryEditor({ id: 'category' }), (node) => node.type === 'CategoryForm').length, 1)
  ui.product.error.status = 403
  assert.equal(findAll(ProductEditor({ id: 'product' }), (node) => node.type === 'ProductForm').length, 0)
})

test('every active admin page has a skeleton loading entrypoint without plain loading text', () => {
  function pages(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const filename = path.join(directory, entry.name)
      return entry.isDirectory() ? pages(filename) : entry.name === 'page.tsx' ? [filename] : []
    })
  }
  const routes = pages('app/(admin)/admin')
  assert.equal(routes.length, 28)
  for (const page of routes) {
    const filename = path.join(path.dirname(page), 'loading.tsx')
    assert.equal(fs.existsSync(filename), true, page)
    const source = fs.readFileSync(filename, 'utf8')
    assert.match(source, /components\/admin\//)
    assert.doesNotMatch(source, /Loading\.\.\./)
  }
})

test('record sale stays private and accepts only a single product UUID for preselection', async () => {
  const load = sourceLoader({
    '@/components/admin/record-sale/record-sale': { RecordSale: 'RecordSale' },
    '@/components/ui/skeleton': { Skeleton: 'Skeleton' },
  })
  const route = 'app/(admin)/admin/inventory/record-sale/'
  const { default: Page, metadata } = load(route + 'page.tsx')
  const id = '00000000-0000-4000-8000-000000000001'
  for (const [product_id, expected] of [[id, id], [undefined, undefined], ['bad', undefined], [[id, id], undefined]]) {
    const page = await Page({ searchParams: Promise.resolve({ product_id }) })
    assert.equal(page.type, 'RecordSale')
    assert.equal(page.props.initialProductId, expected)
  }
  assert.equal(metadata.robots.index, false)
  assert.equal(metadata.robots.follow, false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/admin/inventory/record-sale'), null)
  const loading = load(route + 'loading.tsx').default()
  assert.equal(loading.type(loading.props).props['aria-label'], 'Loading record sale')
})

test('skeletons announce loading and hide decorative shapes with reduced motion support', () => {
  const stubs = {
    '@/components/ui/skeleton': { Skeleton: 'Skeleton' },
    '@/components/admin/loading/admin-loading-heading': { AdminLoadingHeading: 'Heading' },
  }
  const load = sourceLoader(stubs)
  for (const [filename, name] of [
    ['products/products-loading', 'ProductsLoading'], ['products/product-editor-loading', 'ProductEditorLoading'],
    ['inventory/inventory-loading', 'InventoryLoading'],
    ['categories/categories-loading', 'CategoriesLoading'], ['categories/category-editor-loading', 'CategoryEditorLoading'],
    ['loading/admin-unavailable-loading', 'AdminUnavailableLoading'],
  ]) {
    const tree = load(`components/admin/${filename}.tsx`)[name]({ title: 'Orders' })
    assert.equal(tree.props.role, 'status')
    assert.equal(String(tree.props['aria-busy']), 'true')
    assert.equal(findAll(tree, (node) => node.props?.['aria-hidden'] === 'true').length, 1)
    assert.equal(findAll(tree, (node) => node.props?.className?.includes('motion-reduce:')).length, 1)
  }
})
