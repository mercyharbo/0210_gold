import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogCopyUi, copyProduct, copyCategory } from './helpers/catalog-copy-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { productFormValues, productFormSchema } = load('lib/validations/admin-product.ts')
const { editProblem, editVersion, editPayload } = load('lib/products/product-edit.ts')
const product = {
  ...copyProduct, details: ['One\ntwo', 'Second'], extended_description_markdown: '    Original',
  related_product_ids: ['00000000-0000-4000-8000-000000000003'],
}
const fixed = {
  ...product, status: 'draft', pricing_type: 'fixed', price: '5000', is_gold_karat_priced: false,
  gold_options: [], uses_gold_options: false, gold_karats: [], sizes: [], colors: [],
}
const variant = {
  id: product.id, size: 's', color: null, price: '5000', stock: 7, image_ids: [product.images[0].media_id],
}

function editor(latest = product) {
  const h = catalogCopyUi()
  h.product.mutate = async () => ({ data: latest })
  const { ProductEditor } = h.load('components/admin/products/product-editor.tsx')
  const props = findAll(ProductEditor({ id: product.id }), (node) => node.type === 'ProductForm')[0].props
  const { ProductForm } = h.load('components/admin/products/product-form.tsx')
  const tree = ProductForm({ ...props, categories: [copyCategory], product })
  const submit = findAll(tree, (node) => node.type === 'form')[0].props.onSubmit
  return { h, submit, props }
}

test('an edit preserves stock and preserves IDs, image order, related products and legacy content', async () => {
  const { h, submit } = editor()
  const values = productFormSchema.parse(productFormValues(product))
  values.name = "Updated product"
  await Promise.all([submit(values), submit(values)])
  const writes = h.calls.filter(([action]) => action === 'put')
  assert.equal(writes.length, 1)
  const [, path, body] = writes[0]
  assert.equal(path, '/admin/products/' + product.id)
  assert.deepEqual(body.gold_options, [{ id: product.id, karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 7, expected_stock: 7 }])
  assert.deepEqual(body.related_product_ids, product.related_product_ids)
  assert.equal(body.images[0].media_id, product.images[0].media_id)
  assert.deepEqual(body.details, product.details)
  assert.equal(body.extended_description_markdown, product.extended_description_markdown)
  assert.equal('sku' in body, false)
  assert.equal(h.calls.at(-1)[1], '/admin/products/' + product.id)
})

test('changed stock, mismatched reads and failed refreshes returning cached data cannot overwrite edits', async () => {
  for (const latest of [{ ...product, id: 'other' }, { ...product, gold_options: [{ ...product.gold_options[0], stock: 6 }] }, product]) {
    const { h, submit, props } = editor(latest)
    if (latest === product) {
      h.cache.set('/api/admin/products/' + product.id, { error: new Error('Unavailable') })
      await assert.rejects(props.readLatest, /Unavailable/)
    }
    await submit(productFormValues(product))
    assert.equal(h.calls.some(([action]) => action === 'put'), false)
    assert.equal(h.resets.length, 0)
  }
  assert.equal(editVersion(product), editVersion({ ...product, available_stock: 2 }))
})

test('server stock conflicts keep the draft and show the backend message', async () => {
  const { h, submit } = editor()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.failure = new ApiError({ status: 409, code: 'STOCK_CHANGED', message: 'Review inventory.' })
  await submit(productFormValues(product))
  assert.equal(h.resets.length, 0)
  assert.deepEqual(h.toasts.at(-1), ['Review inventory.', 'failure'])
})

test('preserve variant identity, gallery and revision and guard initial stock allocation', () => {
  const saved = { ...fixed, variants: [variant], variant_revision: 3 }
  const values = productFormSchema.parse(productFormValues(saved))
  assert.equal(editProblem(saved, values), null)
  const body = editPayload(saved, values)
  assert.equal(body.variant_revision, 3)
  assert.deepEqual(body.variants, [variant])
  values.variants[0].size = 'm'
  assert.match(editProblem(saved, values), /sizes/)
  values.variants = []
  assert.match(editProblem(saved, values), /zero stock/)
  const conversion = { ...productFormValues(fixed), uses_variants: true, variants: [{ ...variant, id: undefined }] }
  assert.match(editProblem(fixed, conversion), /zero stock/)
  conversion.variants[0].stock = 0
  assert.equal(editProblem({ ...fixed, stock: 0 }, conversion), null)
  assert.match(editProblem({ ...fixed, status: 'active' }, conversion), /draft/)
})

test('stocked gold selections, saved ranges and active gold pricing are guarded', () => {
  const values = productFormValues(product)
  assert.match(editProblem(product, { ...values, uses_gold_options: false }), /draft/)
  assert.match(editProblem(product, { ...values, gold_options: [] }), /zero stock/)
  assert.match(editProblem(product, { ...values, weight_setup: 'exact' }), /ranges/)
  values.gold_options[0].stock = 5
  assert.match(editProblem(product, values), /Inventory/)
  assert.match(editProblem(fixed, { ...productFormValues(fixed), stock: 6 }), /Inventory/)
  values.gold_options[0].karat = '22k'
  assert.match(editProblem(product, values), /karats/)
})
