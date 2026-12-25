import { z } from 'zod'
import { productColorOptions, productKaratOptions, productLabelOptions, productSizeOptions } from '@/lib/products/product-options'

const money = /^\d{1,14}(\.\d{1,2})?$/
const weight = /^\d{1,9}(\.\d{1,3})?$/
export const productFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a product name.').max(200),
  slug: z.string().max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase words separated by hyphens.'),
  description: z.string().trim().min(1, 'Enter a description.').max(20000),
  short_description: z.string().max(500),
  extended_description_markdown: z.string().max(30000),
  product_type: z.enum(['jewellery', 'clothing', 'footwear', 'bag', 'accessory', 'other']),
  audiences: z.array(z.enum(['women', 'men', 'unisex', 'children'])).max(4),
  key_highlights: z.array(z.string().trim().min(1).max(300)).max(20),
  material: z.string().trim().max(300),
  length_mm: z.string(),
  width_mm: z.string(),
  height_mm: z.string(),
  authenticity_information: z.string().max(5000),
  care_guide_id: z.string().uuid().nullable(),
  size_guide_id: z.string().uuid().nullable(),
  related_product_ids: z.array(z.string().uuid()).max(12),
  availability_mode: z.enum(['owned_stock', 'supplier']),
  supplier_available: z.boolean(),
  retail_addition_fixed: z.string(),
  retail_addition_per_gram: z.string(),
  retail_addition_percent: z.string(),
  show_gold_breakdown: z.boolean(),
  variants: z.array(z.object({
    id: z.string().uuid().optional(),
    size: z.enum(productSizeOptions).nullable(),
    color: z.enum(productColorOptions).nullable(),
    price: z.string(),
    stock: z.number().int().nonnegative().max(2147483647),
    image_ids: z.array(z.string().uuid()).max(8).optional(),
  })).max(100),
  variant_revision: z.number().int().nonnegative(),
  expected_stock: z.number().int().nonnegative().optional(),
  category_id: z.string().min(1, 'Choose a category.'),
  pricing_type: z.enum(['', 'fixed', 'starting_from']),
  price: z.string(),
  is_gold_karat_priced: z.boolean(),
  uses_gold_options: z.boolean(),
  weight_setup: z.enum(['exact', 'range']),
  gold_options: z.array(z.object({
    id: z.string().uuid().optional(), karat: z.enum(productKaratOptions),
    weight_grams: z.string().regex(weight, 'Use up to 3 decimal places.').refine((value) => Number(value) > 0, 'Enter a positive weight.'),
    stock: z.number().int().nonnegative(),
    expected_stock: z.number().int().nonnegative().optional(),
    max_weight_grams: z.number().int().min(1).max(999999999).optional(),
  })).max(100),
  gold_weight_grams: z.string(),
  making_charge: z.string().regex(money, 'Enter a nonnegative NGN amount with up to 2 decimal places.'),
  stock: z.number().int('Enter a whole stock count.').nonnegative('Stock cannot be negative.'),
  status: z.enum(['draft', 'active', 'archived']),
  label: z.enum(['', ...productLabelOptions]),
  sizes: z.array(z.enum(productSizeOptions)),
  colors: z.array(z.enum(productColorOptions)),
  gold_karats: z.array(z.enum(productKaratOptions)).max(3),
  details: z.string(),
  note: z.string().max(5000),
  images: z.array(z.object({
    media_id: z.string().uuid(), url: z.string().url(),
    alt: z.string().trim().min(1, 'Describe this image.').max(300),
  })).max(8, 'Use at most 8 images.'),
}).superRefine((values, context) => {
  const invalid = (field: keyof typeof values, message: string) => context.addIssue({ code: 'custom', path: [field], message })
  for (const field of ['length_mm', 'width_mm', 'height_mm'] as const) {
    const value = values[field]
    if (value && (!weight.test(value) || Number(value) <= 0))
      context.addIssue({ code: 'custom', path: [field], message: 'Enter a positive measurement with up to 3 decimal places.' })
  }
  if (values.retail_addition_percent && (!/^\d{1,3}(\.\d{1,2})?$/.test(values.retail_addition_percent) || Number(values.retail_addition_percent) > 100))
    invalid('retail_addition_percent', 'Percentage addition must be between 0 and 100.')
  for (const field of ['retail_addition_fixed', 'retail_addition_per_gram'] as const) {
    if (values[field] && (!money.test(values[field]) || Number(values[field]) < 0))
      context.addIssue({ code: 'custom', path: [field], message: 'Enter a nonnegative NGN amount with up to 2 decimal places.' })
  }
  if (values.variants.length && (values.is_gold_karat_priced || values.uses_gold_options || values.gold_karats.length || values.gold_options.length))
    invalid('variants', 'Independent variants cannot be combined with gold-rate options.')
  const combinations = values.variants.map((row) => `${row.size ?? ''}:${row.color ?? ''}`)
  if (new Set(combinations).size !== combinations.length)
    invalid('variants', 'Variant size and colour combinations must be unique.')
  if (new Set(values.variants.map((row) => `${!!row.size}:${!!row.color}`)).size > 1)
    invalid('variants', 'Use the same dimensions for all variants.')
  if (values.variants.reduce((sum, row) => sum + row.stock, 0) > 2147483647)
    invalid('variants', 'Combined variant stock exceeds the supported count.')
  if (!values.is_gold_karat_priced && (values.show_gold_breakdown ||
      [values.retail_addition_fixed, values.retail_addition_per_gram, values.retail_addition_percent].some((value) => Number(value) !== 0)))
    invalid('retail_addition_fixed', 'Retail additions require gold-rate pricing.')
  values.variants.forEach((row, index) => {
    if (!row.size && !row.color)
      context.addIssue({ code: 'custom', path: ['variants', index, 'size'], message: 'Choose a size or colour.' })
    if ((row.image_ids ?? []).some((id) => !values.images.some((image) => image.media_id === id)) ||
        new Set(row.image_ids ?? []).size !== (row.image_ids ?? []).length)
      context.addIssue({ code: 'custom', path: ['variants', index, 'image_ids'], message: 'Choose unique images from the product gallery.' })
    if (!/^\d{1,14}$/.test(row.price) || Number(row.price) <= 0)
      context.addIssue({ code: 'custom', path: ['variants', index, 'price'], message: 'Enter a positive whole-naira price.' })
  })
  if (!values.pricing_type) invalid('pricing_type', 'Choose supported price presentation before saving.')
  if (!values.is_gold_karat_priced && !values.variants.length && (!money.test(values.price) || Number(values.price) <= 0))
    invalid('price', 'Enter a positive NGN price with up to 2 decimal places.')
  if (values.is_gold_karat_priced && values.uses_gold_options) {
    if (!values.gold_options.length) invalid('gold_options', 'Add at least one confirmed carat and weight.')
    const pairs = values.gold_options.map((row) => `${row.karat}:${Number(row.weight_grams)}`)
    if (new Set(pairs).size !== pairs.length) invalid('gold_options', 'Each carat and weight combination must be unique.')
    if (values.weight_setup === 'range') {
      if (new Set(values.gold_options.map((row) => row.karat)).size !== values.gold_options.length)
        invalid('gold_options', 'Use one weight range per carat.')
      values.gold_options.forEach((row, index) => {
        if (row.max_weight_grams === undefined) context.addIssue({ code: 'custom', path: ['gold_options', index, 'max_weight_grams'], message: 'Enter a maximum whole weight.' })
      })
    }
  } else if (values.is_gold_karat_priced) {
    if (!weight.test(values.gold_weight_grams) || Number(values.gold_weight_grams) <= 0)
      invalid('gold_weight_grams', 'Enter a positive weight with up to 3 decimal places.')
    if (!values.gold_karats.length) invalid('gold_karats', 'Choose at least one karat for gold-rate pricing.')
  } else if (values.gold_weight_grams && (!weight.test(values.gold_weight_grams) || Number(values.gold_weight_grams) <= 0)) {
    invalid('gold_weight_grams', 'Enter a positive weight or leave it blank.')
  }
  if (values.pricing_type === 'starting_from' && !values.variants.length && (!values.is_gold_karat_priced || (!values.uses_gold_options && values.gold_karats.length < 2)))
    invalid('pricing_type', 'Starting from requires gold-rate pricing and at least two karats.')
  if (values.status === 'active' && !values.images.length) invalid('images', 'Published products require an image.')
  for (const name of ['sizes', 'colors', 'gold_karats'] as const)
    if (new Set(values[name]).size !== values[name].length) invalid(name, 'Choose each option only once.')
  const details = values.details.split('\n').map((line) => line.trim()).filter(Boolean)
  if (details.length > 30 || details.some((line) => line.length > 500)) invalid('details', 'Use up to 30 details, each no longer than 500 characters.')
})

export type ProductFormValues = z.infer<typeof productFormSchema>
