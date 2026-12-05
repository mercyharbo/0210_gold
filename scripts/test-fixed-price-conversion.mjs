import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { catalogCopyUi, copyProduct, copyCategory } from './helpers/catalog-copy-harness.mjs'

test('configured price remains visible and a draft gold selection clears inherited pricing/stock', () => {
  const values = { is_gold_karat_priced: true, uses_gold_options: true, weight_setup: 'range',
    price: '800000', stock: 7, gold_karats: ['18k'], gold_weight_grams: '1', making_charge: '5000' }
  const stubs = {
    'react-hook-form': {
      useWatch: ({ name }) => values[name],
      useFormContext: () => ({ control: {}, formState: { errors: {} }, getValues: (name) => values[name],
        setValue: (name, value) => { values[name] = value } }),
      Controller: 'Controller',
    },
    './product-input': { ProductInput: 'Input', ProductSelect: 'ProductSelect' },
    './product-options': { ProductOptions: 'Options' }, './product-gold-options': { ProductGoldOptions: 'GoldOptions' },
  }
  for (const [file, names] of Object.entries({ card: ['Card', 'CardContent', 'CardHeader', 'CardTitle'],
    field: ['Field', 'FieldError', 'FieldGroup', 'FieldLabel'],
    select: ['Select', 'SelectContent', 'SelectGroup', 'SelectItem', 'SelectTrigger', 'SelectValue'] })) {
    stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  const { ProductPricingFields } = sourceLoader(stubs)('components/admin/products/product-pricing-fields.tsx')
  const field = { onChange: (value) => { values.is_gold_karat_priced = value } }
  const render = (lockedGoldOptions) => {
    const tree = ProductPricingFields({ lockedGoldOptions, lockedRanges: true })
    return findAll(tree, (node) => node.type === 'Controller')[0].props.render({ field })
  }
  const option = (tree) => findAll(tree, (node) => node.type === 'SelectItem' && node.props.value === 'fixed')[0]
  assert.equal(option(render(true)).props.disabled, true)
  assert.equal(option(render(false)).props.disabled, false)
  findAll(render(false), (node) => node.type === 'Select')[0].props.onValueChange('fixed')
  assert.equal(values.is_gold_karat_priced, false)
  assert.equal(values.uses_gold_options, false)
  assert.equal(values.price, '')
  assert.equal(values.stock, 0)
  assert.deepEqual(values.gold_karats, [])
})

test('saved draft copy offers fixed pricing and saves through PUT with a confirmed price', async () => {
  const h = catalogCopyUi(), { ProductForm } = h.load('components/admin/products/product-form.tsx')
  const draft = { ...copyProduct, status: 'draft' }
  const tree = ProductForm({ product: draft, categories: [copyCategory] })
  assert.equal(findAll(tree, (node) => node.type === 'Pricing')[0].props.lockedGoldOptions, false)
  const values = { ...h.defaults[0], is_gold_karat_priced: false, uses_gold_options: false,
    pricing_type: 'fixed', price: '250000.00', stock: 2, gold_karats: [], gold_weight_grams: '', making_charge: '0' }
  const { productFormSchema } = h.load('lib/validations/admin-product.ts')
  assert.equal(productFormSchema.safeParse({ ...values, price: '' }).success, false)
  assert.equal(productFormSchema.safeParse(values).success, true)
  await findAll(tree, (node) => node.type === 'form')[0].props.onSubmit(values)
  assert.equal(h.calls[0][0], 'put')
  assert.equal(h.calls[0][2].price, '250000.00')
  assert.equal(h.calls[0][2].uses_gold_options, false)
  assert.deepEqual(h.calls[0][2].gold_options, [])
  assert.equal(h.resets.length, 1)
})
