import { z } from 'zod'
import type { components } from '@/types/api-schema'
import type { CatalogProduct } from '@/types/catalog'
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
    size: z.string().nullable(),
    color: z.enum(productColorOptions).nullable(),
    price: z.string(),
    stock: z.number().int().nonnegative(),
    image_ids: z.array(z.string().uuid()).optional(),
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
  if (values.uses_gold_options && values.variants.length)
    invalid('variants', 'Independent variants cannot be combined with gold-rate options.')
  const combinations = values.variants.map((row) => `${row.size ?? ''}:${row.color ?? ''}`)
  if (new Set(combinations).size !== combinations.length)
    invalid('variants', 'Variant size and colour combinations must be unique.')
  values.variants.forEach((row, index) => {
    if (!/^\d{1,14}$/.test(row.price) || Number(row.price) <= 0)
      context.addIssue({ code: 'custom', path: ['variants', index, 'price'], message: 'Enter a positive whole-naira price.' })
  })
  if (!values.pricing_type) invalid('pricing_type', 'Choose supported price presentation before saving.')
  if (!values.is_gold_karat_priced && (!money.test(values.price) || Number(values.price) <= 0))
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
  if (values.pricing_type === 'starting_from' && (!values.is_gold_karat_priced || (!values.uses_gold_options && values.gold_karats.length < 2)))
    invalid('pricing_type', 'Starting from requires gold-rate pricing and at least two karats.')
  if (values.status === 'active' && !values.images.length) invalid('images', 'Published products require an image.')
  for (const name of ['sizes', 'colors', 'gold_karats'] as const)
    if (new Set(values[name]).size !== values[name].length) invalid(name, 'Choose each option only once.')
  const details = values.details.split('\n').map((line) => line.trim()).filter(Boolean)
  if (details.length > 30 || details.some((line) => line.length > 500)) invalid('details', 'Use up to 30 details, each no longer than 500 characters.')
})

export type ProductFormValues = z.infer<typeof productFormSchema>
export type ProductWrite = components['schemas']['ProductBody']

export function productFormValues(product?: CatalogProduct): ProductFormValues {
  return {
    name: product?.name ?? '', slug: product?.slug ?? '', description: product?.description ?? '',
    short_description: product?.short_description ?? '',
    extended_description_markdown: product?.extended_description_markdown ?? '',
    product_type: product?.product_type ?? 'other',
    audiences: [...(product?.audiences ?? [])],
    key_highlights: [...(product?.key_highlights ?? [])],
    material: product?.material ?? '',
    length_mm: product?.length_mm ?? '',
    width_mm: product?.width_mm ?? '',
    height_mm: product?.height_mm ?? '',
    authenticity_information: product?.authenticity_information ?? '',
    care_guide_id: product?.care_guide_id ?? null,
    size_guide_id: product?.size_guide_id ?? null,
    related_product_ids: [...(product?.related_product_ids ?? [])],
    availability_mode: product?.availability_mode ?? 'owned_stock',
    supplier_available: product?.supplier_available ?? false,
    retail_addition_fixed: product?.retail_addition_fixed ?? '0',
    retail_addition_per_gram: product?.retail_addition_per_gram ?? '0',
    retail_addition_percent: product?.retail_addition_percent ?? '0',
    show_gold_breakdown: product?.show_gold_breakdown ?? false,
    variants: product?.variants?.map((row) => ({
      id: row.id,
      size: row.size ?? null,
      color: row.color && productColorOptions.includes(row.color as typeof productColorOptions[number]) ? row.color : null,
      price: String(row.price),
      stock: row.stock,
      image_ids: row.image_ids ?? [],
    })) ?? [],
    variant_revision: product?.variant_revision ?? 0,
    expected_stock: product?.stock,
    category_id: product?.category_id ?? '',
    pricing_type: product?.pricing_type === 'price_on_request' ? '' : product?.pricing_type ?? 'fixed',
    price: product?.price == null ? '' : String(product.price),
    is_gold_karat_priced: product?.is_gold_karat_priced ?? false,
    uses_gold_options: product?.uses_gold_options ?? false,
    weight_setup: product?.uses_gold_options && product.gold_options?.every((row) => row.max_weight_grams == null) ? 'exact' : 'range',
    gold_options: product?.gold_options?.map((row) => ({
      id: row.id,
      karat: productKaratOptions.find((karat) => karat === row.karat) ?? '18k',
      weight_grams: String(row.weight_grams),
      stock: row.stock, expected_stock: row.stock, max_weight_grams: row.max_weight_grams ?? undefined,
    })) ?? [],
    gold_weight_grams: product?.gold_weight_grams == null ? '' : String(product.gold_weight_grams),
    making_charge: String(product?.making_charge ?? '0'), stock: product?.stock ?? 0,
    status: product?.status ?? 'draft', label: product?.label ?? '',
    sizes: product?.sizes?.filter((size): size is ProductFormValues['sizes'][number] => productSizeOptions.includes(size as typeof productSizeOptions[number])) ?? [],
    colors: product?.colors?.filter((color): color is ProductFormValues['colors'][number] => productColorOptions.includes(color as typeof productColorOptions[number])) ?? [],
    gold_karats: product?.gold_karats?.filter((karat): karat is ProductFormValues['gold_karats'][number] => productKaratOptions.includes(karat as typeof productKaratOptions[number])) ?? [],
    details: product?.details?.join('\n') ?? '', note: product?.note ?? '',
    images: product?.images.map(({ media_id, url, alt }) => ({ media_id, url, alt })) ?? [],
  }
}

export function productPayload(values: ProductFormValues): ProductWrite {
  if (!values.pricing_type) throw new Error('Choose a price presentation.')
  const { weight_setup, ...fields } = values
  return {
    ...fields, pricing_type: values.pricing_type,
    short_description: values.short_description.trim(),
    extended_description_markdown: values.extended_description_markdown,
    key_highlights: values.key_highlights.map((item) => item.trim()).filter(Boolean),
    material: values.material.trim() || null,
    length_mm: values.length_mm || null,
    width_mm: values.width_mm || null,
    height_mm: values.height_mm || null,
    authenticity_information: values.authenticity_information.trim() || null,
    care_guide_id: values.care_guide_id,
    size_guide_id: values.size_guide_id,
    related_product_ids: values.related_product_ids,
    retail_addition_fixed: values.retail_addition_fixed || '0',
    retail_addition_per_gram: values.retail_addition_per_gram || '0',
    retail_addition_percent: values.retail_addition_percent || '0',
    variants: values.variants,
    gold_options: values.uses_gold_options ? values.gold_options.map((row) => ({
      ...row, weight_grams: weight_setup === 'range' ? '1' : row.weight_grams,
      max_weight_grams: weight_setup === 'range' ? row.max_weight_grams : undefined,
    })) : [],
    gold_karats: values.uses_gold_options ? [...new Set(values.gold_options.map((row) => row.karat))] : values.gold_karats,
    price: values.is_gold_karat_priced ? null : values.price || null, gold_weight_grams: values.gold_weight_grams || null,
    note: values.note.trim() || null, label: values.label || null,
    details: values.details.split('\n').map((line) => line.trim()).filter(Boolean),
    images: values.images.map(({ media_id, alt }) => ({ media_id, alt })),
  }
}

export function rangeFormOptions(rows: ProductFormValues['gold_options']): ProductFormValues['gold_options'] {
  return [...new Set(rows.map((row) => row.karat))].map((karat) => {
    const oneGram = rows.find((row) => row.karat === karat && Number(row.weight_grams) === 1)
    return { id: oneGram?.id, expected_stock: oneGram?.expected_stock, karat,
      weight_grams: '1', max_weight_grams: 1, stock: 0 }
  })
}
