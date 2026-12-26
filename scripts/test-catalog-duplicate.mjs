import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { catalogCopyUi, copyProduct, copyCategory, COPY_SOURCE } from './helpers/catalog-copy-harness.mjs'

const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

test('duplicate defaults copy editable details/media but omit inventory identities and publication', () => {
  const { duplicateProductValues, duplicateCategoryValues } = sourceLoader()('lib/catalog/duplicate.ts')
  const product = duplicateProductValues(copyProduct)
  assert.equal(product.name, 'Gold ring (copy)')
  assert.equal(product.slug, 'gold-ring-copy')
  assert.equal(product.status, 'draft')
  assert.equal(product.stock, 0)
  assert.deepEqual(product.gold_options, [{ karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 0 }])
  assert.equal(product.images[0].media_id, copyProduct.images[0].media_id)
  assert.equal('id' in product, false)
  product.images[0].alt = 'Changed copy'
  assert.equal(copyProduct.images[0].alt, 'Gold ring')
  assert.equal(copyProduct.stock, 7)
  const category = duplicateCategoryValues(copyCategory)
  assert.equal(category.name, 'Gold (copy)')
  assert.equal(category.sku_code, '')
  assert.equal(category.is_active, false)
  assert.equal(category.is_featured, false)
  assert.equal('products' in category, false)
  const long = duplicateProductValues({ ...copyProduct, name: 'x'.repeat(200), slug: 'x'.repeat(180) })
  assert.equal(long.name.length, 200)
  assert.equal(long.slug.length, 180)
})

test('category SKU codes normalize ASCII case and reject invalid values', () => {
  const { categoryFormSchema } = sourceLoader()('lib/validations/admin-category.ts')
  const values = {
    name: 'Bracelets',
    slug: 'bracelets',
    sku_code: ' br ',
    category_type: 'Gold',
    description: '',
    is_active: true,
    is_featured: false,
    sort_order: 0,
    featured_sort_order: 0,
    images: [],
  }
  assert.equal(categoryFormSchema.parse(values).sku_code, 'BR')
  assert.equal(categoryFormSchema.parse({ ...values, sku_code: '  ' }).sku_code, '')

  for (const sku_code of ['B', 'BR1', 'B-R', 'B R', 'ABCDE', 'ßr']) {
    const result = categoryFormSchema.safeParse({ ...values, sku_code })
    assert.equal(result.success, false, `${sku_code} should be rejected`)
    assert.equal(result.error.issues[0].path[0], 'sku_code')
  }
})

test('both row dropdowns navigate to copy forms without creating records on selection', () => {
  const h = catalogCopyUi()
  const { ProductActions } = h.load('components/admin/products/product-actions.tsx')
  const { CategoryActions } = h.load('components/admin/categories/category-actions.tsx')
  const product = ProductActions({ permissions: { create: true, edit: false, delete: false }, product: copyProduct, disabled: false, onDelete: () => {} })
  const category = CategoryActions({ category: copyCategory, disabled: false, onDelete: () => {} })
  assert.ok(findAll(product, (node) => node.type === 'Link').some((node) => node.props.href === `/admin/products/new?duplicate=${COPY_SOURCE}`))
  assert.ok(findAll(category, (node) => node.type === 'Link').some((node) => node.props.href === `/admin/categories/new?duplicate=${COPY_SOURCE}`))
  assert.equal(h.calls.length, 0)
})

test('copy editors use existing owned reads, loading/errors and stable form keys; invalid sources never become blank copies', () => {
  const h = catalogCopyUi()
  const { ProductEditor } = h.load('components/admin/products/product-editor.tsx')
  const { CategoryEditor } = h.load('components/admin/categories/category-editor.tsx')
  const props = { duplicateId: COPY_SOURCE }
  let productForm = find(ProductEditor(props), 'ProductForm')
  assert.equal(productForm.props.product, undefined)
  assert.equal(productForm.props.duplicateOf.id, COPY_SOURCE)
  assert.equal(find(CategoryEditor(props), 'CategoryForm').props.category, undefined)
  h.product.isValidating = true
  h.product.error = { status: 503, message: 'Refresh failed.' }
  assert.equal(find(ProductEditor(props), 'ProductForm').key, productForm.key)
  for (const status of [401, 403, 404]) {
    h.product.error = h.category.error = { status, message: 'Source unavailable.' }
    assert.equal(find(ProductEditor(props), 'ProductForm'), undefined)
    assert.equal(find(CategoryEditor(props), 'CategoryForm'), undefined)
  }
  ProductEditor({ duplicateId: 'bad-reference' })
  assert.deepEqual(h.calls.at(-1), ['read-product', null])
  h.product.data = undefined; h.product.error = undefined; h.product.isLoading = true
  assert.equal(ProductEditor(props).type, 'ProductLoading')
  h.category.data = undefined; h.category.error = undefined; h.category.isLoading = true
  assert.equal(CategoryEditor(props).type, 'CategoryLoading')
})

test('copies use POST only after save and do not overwrite source records', async () => {
  for (const [kind, source] of [['product', copyProduct], ['category', copyCategory]]) {
    const h = catalogCopyUi()
    const formModule = h.load(`components/admin/${kind === 'product' ? 'products' : 'categories'}/${kind}-form.tsx`)
    const Component = kind === 'product' ? formModule.ProductForm : formModule.CategoryForm
    const tree = Component({ duplicateOf: source, categories: [copyCategory] })
    assert.equal(h.calls.length, 0)
    await find(tree, 'form').props.onSubmit(h.defaults[0])
    assert.equal(h.calls[0][0], 'post')
    assert.equal(h.calls[0][1], `/admin/${kind === 'product' ? 'products' : 'categories'}`)
    assert.equal('id' in h.calls[0][2], false)
    if (kind === 'product') assert.equal('id' in h.calls[0][2].gold_options[0], false)
    if (kind === 'category') {
      assert.equal(h.calls[0][2].sku_code, null)
      assert.equal(h.calls[0][2].is_active, false)
      assert.equal(h.calls[0][2].is_featured, false)
      assert.equal(h.calls[0][2].images[0].url, undefined)
      assert.equal(h.resets[0].sku_code, 'BR')
      assert.equal(copyCategory.sku_code, 'BR')
    }
    assert.equal(h.resets.length, 1)
  }
})

test('category create permits a shared code and uses the server-saved code', async () => {
  const h = catalogCopyUi()
  h.request.response = { ...copyCategory, id: COPY_SOURCE, sku_code: 'BR' }
  const { CategoryForm } = h.load('components/admin/categories/category-form.tsx')
  const tree = CategoryForm({})
  const { categoryFormSchema } = h.load('lib/validations/admin-category.ts')
  const values = categoryFormSchema.parse({ ...h.defaults[0], name: 'Bracelets', slug: 'bracelets', sku_code: ' br ' })

  await find(tree, 'form').props.onSubmit(values)

  assert.equal(h.calls[0][0], 'post')
  assert.equal(h.calls[0][1], '/admin/categories')
  assert.equal(h.calls[0][2].sku_code, 'BR')
  assert.equal(h.resets[0].sku_code, 'BR')
  assert.equal(h.calls.some(([kind]) => kind === 'put'), false)
})

test('category edit preserves a saved SKU code and reports immutable conflicts inline', async () => {
  const h = catalogCopyUi()
  const { CategoryForm } = h.load('components/admin/categories/category-form.tsx')
  const { ApiError } = h.load('lib/api/client.ts')
  const category = { ...copyCategory, id: COPY_SOURCE }
  const tree = CategoryForm({ category })

  assert.equal(h.defaults[0].sku_code, 'BR')
  const details = find(tree, 'CategoryDetails')
  assert.equal(details.props.skuCodeReadOnly, true)

  const values = { ...h.defaults[0], name: 'Updated gold', slug: 'updated-gold' }
  h.request.failure = new ApiError({
    status: 409,
    code: 'SKU_CODE_IMMUTABLE',
    message: 'An assigned category SKU code cannot be changed.',
    fieldErrors: { sku_code: ['Keep the assigned SKU code.'] },
  })

  await find(tree, 'form').props.onSubmit(values)

  assert.equal(h.calls[0][0], 'put')
  assert.equal(h.calls[0][1], `/admin/categories/${COPY_SOURCE}`)
  assert.equal(h.calls[0][2].sku_code, 'BR')
  assert.equal(h.calls[0][2].name, 'Updated gold')
  assert.equal(h.calls[0][2].description, copyCategory.description)
  assert.equal(h.calls[0][2].is_active, copyCategory.is_active)
  assert.equal(h.calls[0][2].is_featured, copyCategory.is_featured)
  assert.equal(h.calls[0][2].sort_order, copyCategory.sort_order)
  assert.equal(h.calls[0][2].featured_sort_order, copyCategory.featured_sort_order)
  assert.deepEqual(h.calls[0][2].images, [{ media_id: copyCategory.images[0].media_id, alt: copyCategory.images[0].alt }])
  assert.equal(h.errors[0][0], 'sku_code')
  assert.match(h.errors[0][1].message, /Reload the latest category before retrying/)
  assert.equal(h.errors[0][2].shouldFocus, true)
  assert.equal(h.resets.length, 0)
  assert.equal(h.calls.filter(([kind]) => kind === 'put').length, 1)
})

test('copy save failures retain drafts and source slug errors focus inline', async () => {
  const h = catalogCopyUi(), { ProductForm } = h.load('components/admin/products/product-form.tsx')
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.failure = new ApiError({ status: 409, message: 'This slug is already used.', fieldErrors: { slug: ['Choose another slug.'] } })
  const tree = ProductForm({ duplicateOf: copyProduct, categories: [copyCategory] })
  await find(tree, 'form').props.onSubmit(h.defaults[0])
  assert.equal(h.resets.length, 0)
  assert.equal(h.errors[0][0], 'slug')
  assert.equal(h.errors[0][2].shouldFocus, true)
  assert.equal(h.toasts[0][0], 'This slug is already used.')
})
