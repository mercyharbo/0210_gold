import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { catalogCopyUi, copyProduct, copyCategory } from './helpers/catalog-copy-harness.mjs'

const emptyDraft = {
  ...copyProduct, status: 'draft', stock: 0,
  gold_options: copyProduct.gold_options.map(option => ({ ...option, stock: 0, available_stock: 0 })),
}

test('configured price remains visible and a draft gold selection clears inherited pricing/stock', () => {
  let pending = null
  const values = { ...emptyDraft, variants: [], price: '', making_charge: '5000' }
  const stubs = {
    react: { useState: () => [pending, (value) => { pending = value }] },
    'react-hook-form': {
      useWatch: ({ name }) => values[name],
      useFormContext: () => ({
        control: {}, formState: { errors: {} }, getValues: (name) => name ? values[name] : values,
        clearErrors: () => {}, setValue: (name, value) => { values[name] = value },
      }),
    },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'Confirm' },
    '@/components/ui/card': { Card: 'Card', CardHeader: 'Header', CardTitle: 'Title', CardContent: 'Content' },
    '@/components/ui/field': { FieldError: 'Error', FieldGroup: 'Group' },
    './product-input': { ProductInput: 'Input' },
    './product-settings-fields': { ProductOptionalFields: 'Settings' },
    './product-gold-options': { ProductGoldOptions: 'Options' },
    './product-gold-settings': { ProductGoldSettings: 'GoldSettings' },
    './product-variants': { ProductVariants: 'Variants' },
  }
  const { ProductPricingFields } = sourceLoader(stubs)('components/admin/products/product-pricing-fields.tsx')
  const render = (status, product = emptyDraft) => ProductPricingFields({ product: { ...product, status } })
  const option = (status) => findAll(render(status), (node) => node.type === 'input')[0]
  assert.equal(findAll(render('draft', copyProduct), node => node.type === 'input')[0].props.disabled, true)
  assert.equal(option('active').props.disabled, true)
  assert.equal(option('draft').props.disabled, false)
  option('draft').props.onChange()
  assert.equal(values.making_charge, '5000')
  findAll(render('draft'), (node) => node.type === 'Confirm')[0].props.onConfirm()
  assert.equal(values.making_charge, '0')
  assert.equal(values.is_gold_karat_priced, false)
  assert.equal(values.uses_gold_options, false)
  assert.equal(values.price, '')
  assert.equal(values.stock, 0)
  assert.deepEqual(values.gold_karats, [])
})

test('saved draft copy offers fixed pricing and saves through PUT with a confirmed price', async () => {
  const h = catalogCopyUi(), { ProductForm } = h.load('components/admin/products/product-form.tsx')
  const draft = emptyDraft
  const tree = ProductForm({ product: draft, categories: [copyCategory] })
  assert.equal(findAll(tree, (node) => node.type === 'Pricing')[0].props.product.status, 'draft')
  const values = { ...h.defaults[0], is_gold_karat_priced: false, uses_gold_options: false, gold_options: [],
    pricing_type: 'fixed', price: '250000.00', stock: 0, gold_karats: [], gold_weight_grams: '', making_charge: '0' }
  const { productFormSchema } = h.load('lib/validations/admin-product.ts')
  assert.equal(productFormSchema.safeParse({ ...values, price: '' }).success, false)
  assert.equal(productFormSchema.safeParse(values).success, true)
  const { editProblem } = h.load('lib/products/product-edit.ts')
  assert.match(editProblem({ ...copyProduct, status: 'draft' }, values), /Inventory/)
  assert.match(editProblem(draft, { ...values, stock: 2 }), /Inventory/)
  await findAll(tree, (node) => node.type === 'form')[0].props.onSubmit(values)
  assert.equal(h.calls[0][0], 'put')
  assert.equal(h.calls[0][2].price, '250000.00')
  assert.equal(h.calls[0][2].uses_gold_options, false)
  assert.deepEqual(h.calls[0][2].gold_options, [])
  assert.equal(h.resets.length, 1)
})
