import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogCopyUi, copyProduct, copyCategory } from './helpers/catalog-copy-harness.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { productFormSchema, productFormValues, productPayload } = load('lib/validations/admin-product.ts')
const { duplicateProductValues } = load('lib/catalog/duplicate.ts')

const CAT_ID = '00000000-0000-4000-8000-000000000001'
const IMG_ID = '00000000-0000-4000-8000-000000000002'
const GUIDE_CARE = '00000000-0000-4000-8000-000000000003'
const GUIDE_SIZE = '00000000-0000-4000-8000-000000000004'
const REL_1 = '00000000-0000-4000-8000-000000000005'
const REL_2 = '00000000-0000-4000-8000-000000000006'
const SELF_ID = '00000000-0000-4000-8000-000000000007'

test('duplicateProductValues preserves content while stripping IDs, stock and self related reference', () => {
  const source = {
    id: SELF_ID,
    name: 'Source chain',
    slug: 'source-chain',
    category_id: CAT_ID,
    category: { name: 'Chains', slug: 'chains' },
    pricing_type: 'fixed',
    price: '120000',
    stock: 9,
    status: 'active',
    description: 'Source desc',
    short_description: 'Short desc',
    extended_description_markdown: '## Details',
    key_highlights: ['Handcrafted'],
    material: 'Gold',
    length_mm: '450',
    width_mm: null,
    height_mm: null,
    authenticity_information: 'Verified',
    care_guide_id: GUIDE_CARE,
    size_guide_id: GUIDE_SIZE,
    related_product_ids: [SELF_ID, REL_1],
    product_type: 'jewellery',
    audiences: ['women'],
    availability_mode: 'owned_stock',
    supplier_available: false,
    making_charge: '0',
    retail_addition_fixed: '0',
    retail_addition_per_gram: '0',
    retail_addition_percent: '0',
    show_gold_breakdown: false,
    is_gold_karat_priced: false,
    uses_gold_options: false,
    gold_options: [],
    variants: [{ id: REL_2, sku: '0210-CH-0001-01', size: 's', color: 'gold', price: '120000', stock: 4, available_stock: 4, available: true, image_ids: [IMG_ID] }],
    variant_revision: 3,
    images: [{ media_id: IMG_ID, url: 'https://storage.example.com/chain.jpg', alt: 'Chain' }],
    details: ['Legacy'],
    note: 'Note',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    display_price: { amount: 120000, currency: 'NGN', available: true },
  }

  const original = productPayload(productFormSchema.parse(productFormValues(source)))
  assert.equal(original.variant_revision, 3)
  assert.equal(original.variants[0].id, REL_2)
  assert.equal(original.variants[0].stock, 4)
  assert.deepEqual(original.variants[0].image_ids, [IMG_ID])
  assert.equal('available_stock' in original.variants[0], false)
  assert.equal('sku' in original.variants[0], false)

  const copy = duplicateProductValues(source)
  assert.equal(copy.status, 'draft')
  assert.equal(copy.stock, 0)
  assert.equal(copy.variant_revision, 0)
  assert.equal(copy.short_description, 'Short desc')
  assert.equal(copy.care_guide_id, GUIDE_CARE)
  assert.deepEqual(copy.related_product_ids, [REL_1])
  assert.equal(copy.variants[0].id, undefined)
  assert.equal(copy.variants[0].stock, 0)
})

const formValues = {
  ...productFormValues(), name: 'Fixture', slug: 'fixture', description: 'Description',
  category_id: CAT_ID, price: '99.50', sizes: ['7.5', '44.5'],
}

test('numeric shared sizes survive edit and invalid highlights, ranges and aggregate stocks fail', () => {
  const saved = productPayload(productFormSchema.parse(formValues))
  assert.deepEqual(productFormValues(saved).sizes, formValues.sizes)
  const gold = { ...formValues, is_gold_karat_priced: true, uses_gold_options: true }
  const row = { karat: '14k', weight_grams: '1', max_weight_grams: 5, stock: 2147483647 }
  for (const invalid of [
    { ...formValues, key_highlights: [{ text: '  ' }] },
    { ...formValues, related_product_ids: [REL_1, REL_1] },
    { ...formValues, width_mm: '0' },
    { ...gold, weight_setup: 'exact', gold_options: [row] },
    { ...gold, gold_options: [row, { ...row, karat: '9k' }] },
    { ...gold, gold_options: [{ ...row, weight_grams: '2' }] },
  ]) assert.equal(productFormSchema.safeParse(invalid).success, false)
})

function editor(props = {}) {
  const h = catalogCopyUi()
  const { ProductForm } = h.load('components/admin/products/product-form.tsx')
  const tree = ProductForm({ categories: [copyCategory], ...props })
  assert.equal(findAll(tree, node => node.type === 'SaveActions').length, 1)
  return { h, submit: findAll(tree, (node) => node.type === 'form')[0]?.props.onSubmit }
}

test('a repeated submit produces one POST, and missing SKU codes block creation', async () => {
  const { h, submit } = editor()
  await Promise.all([submit(formValues), submit(formValues)])
  assert.equal(h.calls.filter(([action]) => action === 'post').length, 1)
  assert.equal('expected_stock' in h.calls[0][2], false)
  const blocked = editor({ categories: [{ ...copyCategory, sku_code: null }] })
  await blocked.submit(formValues)
  assert.equal(blocked.h.calls.length, 0)
  assert.equal(blocked.h.errors[0][0], 'category_id')
})

test('edits carry the original stock count and protect saved variants from mode changes', async () => {
  const product = { ...copyProduct, ...productPayload(formValues), stock: 7 }
  const { h, submit } = editor({ product })
  await submit({ ...formValues, stock: 4 })
  assert.equal(h.calls.length, 0)
  await submit({ ...formValues, stock: 7 })
  assert.equal(h.calls[0][0], 'put')
  assert.equal(h.calls[0][2].expected_stock, 7)
  assert.equal(h.calls[0][2].stock, 7)
  const existing = editor({ product: { ...product, variant_revision: 1 } })
  await existing.submit(formValues)
  assert.equal(existing.h.calls.length, 0)
  assert.equal(existing.h.errors[0][0], 'status')
})

test('map nested validation paths and preserve the draft on failure', async () => {
  const { h, submit } = editor()
  const { ApiError } = h.load('lib/api/client.ts')
  h.request.failure = new ApiError({
    status: 422, message: 'Check the product.',
    fieldErrors: { 'body.key_highlights.0': ['Enter text.'], 'variants[1].stock': ['Invalid quantity.'] },
  })
  await submit(formValues)
  assert.deepEqual(h.errors.map(([field]) => field), ['key_highlights.0.text', 'variants.1.stock'])
  assert.equal(h.resets.length, 0)
})
