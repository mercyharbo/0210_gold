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
  assert.equal(category.is_active, false)
  assert.equal(category.is_featured, false)
  assert.equal('products' in category, false)
  const long = duplicateProductValues({ ...copyProduct, name: 'x'.repeat(200), slug: 'x'.repeat(180) })
  assert.equal(long.name.length, 200)
  assert.equal(long.slug.length, 180)
})

test('both row dropdowns navigate to copy forms without creating records on selection', () => {
  const h = catalogCopyUi()
  const { ProductActions } = h.load('components/admin/products/product-actions.tsx')
  const { CategoryActions } = h.load('components/admin/categories/category-actions.tsx')
  const product = ProductActions({ product: copyProduct, disabled: false, onDelete: () => {} })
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
    assert.equal(h.resets.length, 1)
  }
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
