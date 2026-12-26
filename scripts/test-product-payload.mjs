import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader()
const { productFormSchema, productFormValues, productPayload } = load('lib/validations/admin-product.ts')
const { isSupportedSize, formatKaratLabel } = load('lib/products/product-options.ts')

const CAT_ID = '00000000-0000-4000-8000-000000000001'
const IMG_ID = '00000000-0000-4000-8000-000000000002'
const GUIDE_CARE = '00000000-0000-4000-8000-000000000003'
const GUIDE_AUTH = '00000000-0000-4000-8000-000000000007'
const GUIDE_SIZE = '00000000-0000-4000-8000-000000000004'
const REL_1 = '00000000-0000-4000-8000-000000000005'
const REL_2 = '00000000-0000-4000-8000-000000000006'

const baseValid = (overrides = {}) => ({
  ...productFormValues(),
  name: 'Example pendant',
  slug: 'example-pendant',
  description: 'Required product description.',
  category_id: CAT_ID,
  price: '450000',
  images: [{ media_id: IMG_ID, url: 'https://storage.example.com/pendant.jpg', alt: 'Front view' }],
  ...overrides,
})

test('structured content, guides, supplier availability and related products map faithfully into payload', () => {
  const values = productFormSchema.parse(baseValid({
    product_type: 'jewellery',
    audiences: ['women', 'men'],
    short_description: '  Brief intro.  ',
    extended_description_markdown: '## Design\n\nDetailed copy.',
    key_highlights: [{ text: '  Polished finish  ' }, { text: 'Lightweight' }],
    material: 'Gold',
    length_mm: '25.5',
    width_mm: '12',
    height_mm: '',
    authenticity_information: 'Owner-verified note.',
    care_guide_id: GUIDE_CARE,
    size_guide_id: GUIDE_SIZE,
    authenticity_guide_id: GUIDE_AUTH,
    related_product_ids: [REL_2, REL_1],
    availability_mode: 'supplier',
    supplier_available: false,
    stock: 0,
  }))

  const payload = productPayload(values)
  assert.equal('sku' in payload, false)
  assert.equal(payload.product_type, 'jewellery')
  assert.deepEqual(payload.audiences, ['women', 'men'])
  assert.equal(payload.short_description, 'Brief intro.')
  assert.equal(payload.extended_description_markdown, '## Design\n\nDetailed copy.')
  assert.deepEqual(payload.key_highlights, ['Polished finish', 'Lightweight'])
  assert.equal(payload.material, 'Gold')
  assert.equal(payload.length_mm, '25.5')
  assert.equal(payload.width_mm, '12')
  assert.equal(payload.height_mm, null)
  assert.equal(payload.authenticity_information, 'Owner-verified note.')
  assert.equal(payload.care_guide_id, GUIDE_CARE)
  assert.equal(payload.size_guide_id, GUIDE_SIZE)
  assert.equal(payload.authenticity_guide_id, GUIDE_AUTH)
  const edit = productFormValues(payload)
  assert.equal(edit.authenticity_guide_id, GUIDE_AUTH)
  const unlinked = productPayload({ ...edit, authenticity_guide_id: '' })
  assert.equal(unlinked.authenticity_guide_id, null)
  assert.equal(unlinked.authenticity_information, payload.authenticity_information)
  assert.deepEqual(payload.related_product_ids, [REL_2, REL_1])
  assert.equal(payload.availability_mode, 'supplier')
  assert.equal(payload.supplier_available, false)
  assert.equal(payload.stock, 0)
  assert.equal(payload.images[0].url, undefined)
})

test('dynamic gold purities (including 14k), exact weights and ranges validate accurately', () => {
  assert.equal(formatKaratLabel('14k'), '14K')

  const exact = productFormSchema.parse(baseValid({
    is_gold_karat_priced: true,
    uses_gold_options: true,
    weight_setup: 'exact',
    price: '',
    gold_options: [
      { karat: '14k', weight_grams: '7.140', stock: 2 },
      { karat: '14k', weight_grams: '10.000', stock: 1 },
    ],
  }))
  const exactPayload = productPayload(exact)
  assert.equal(exactPayload.gold_options[0].karat, '14k')
  assert.equal(exactPayload.gold_options[0].weight_grams, '7.140')
  assert.equal('id' in exactPayload.gold_options[0], false)

  assert.equal(
    productFormSchema.safeParse(baseValid({
      is_gold_karat_priced: true,
      uses_gold_options: true,
      weight_setup: 'exact',
      price: '',
      gold_options: [
        { karat: '14k', weight_grams: '5.0', stock: 1 },
        { karat: '14k', weight_grams: '5', stock: 2 },
      ],
    })).success,
    false,
  )

  assert.equal(
    productFormSchema.safeParse(baseValid({
      is_gold_karat_priced: true,
      uses_gold_options: true,
      weight_setup: 'range',
      price: '',
      gold_options: [
        { karat: '18k', weight_grams: '1', max_weight_grams: 10, stock: 2 },
        { karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 3 },
      ],
    })).success,
    false,
  )
})

test('variants enforce dimensions, unique pairs, whole NGN prices, gallery refs and draft-only status', () => {
  assert.equal(isSupportedSize('7.5'), true)
  assert.equal(isSupportedSize('42'), true)
  assert.equal(isSupportedSize('0'), false)
  assert.equal(isSupportedSize('huge'), false)

  const validVariants = productFormSchema.parse(baseValid({
    uses_variants: true,
    variant_structure: 'both',
    status: 'draft',
    price: '',
    variants: [
      { size: '7.5', color: 'gold', price: '25000', stock: 3, image_ids: [IMG_ID] },
      { size: '8', color: 'gold', price: '27000', stock: 2, image_ids: [] },
    ],
  }))
  const variantPayload = productPayload(validVariants)
  assert.equal(variantPayload.is_gold_karat_priced, false)
  assert.equal(variantPayload.uses_gold_options, false)
  assert.equal(variantPayload.variants.length, 2)
  assert.deepEqual(variantPayload.variants[0].image_ids, [IMG_ID])
  assert.equal('formKey' in variantPayload.variants[0], false)

  assert.equal(
    productFormSchema.safeParse(baseValid({
      uses_variants: true,
      variant_structure: 'both',
      status: 'active',
      price: '',
      variants: [{ size: 's', color: 'black', price: '25000', stock: 1, image_ids: [] }],
    })).success,
    false,
  )

  assert.equal(
    productFormSchema.safeParse(baseValid({
      uses_variants: true,
      variant_structure: 'size',
      status: 'draft',
      price: '',
      variants: [{ size: 's', color: '', price: '25000.50', stock: 1, image_ids: [] }],
    })).success,
    false,
  )

  assert.equal(
    productFormSchema.safeParse(baseValid({
      uses_variants: true,
      variant_structure: 'size',
      status: 'draft',
      price: '',
      variants: [
        { size: 's', color: '', price: '25000', stock: 1, image_ids: [] },
        { size: 's', color: '', price: '27000', stock: 2, image_ids: [] },
      ],
    })).success,
    false,
  )

  assert.equal(
    productFormSchema.safeParse(baseValid({
      uses_variants: true,
      variant_structure: 'size',
      status: 'draft',
      price: '',
      variants: [{ size: 's', color: '', price: '25000', stock: 1, image_ids: [REL_1] }],
    })).success,
    false,
  )
})
