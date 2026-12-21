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
    category_id: product?.category_id ?? '',
    pricing_type: product?.pricing_type === 'price_on_request' ? '' : product?.pricing_type ?? 'fixed',
    price: product?.price == null ? '' : String(product.price),
    is_gold_karat_priced: product?.is_gold_karat_priced ?? false,
    uses_gold_options: product?.uses_gold_options ?? false,
    weight_setup: product?.uses_gold_options && product.gold_options?.every((row) => row.max_weight_grams == null) ? 'exact' : 'range',
    gold_options: product?.gold_options?.flatMap((row) => {
      const parsedKarat = z.enum(productKaratOptions).safeParse(row.karat)
      if (!parsedKarat.success) return []
      return [{
        id: row.id, karat: parsedKarat.data, weight_grams: String(row.weight_grams),
        stock: row.stock, expected_stock: row.stock, max_weight_grams: row.max_weight_grams ?? undefined,
      }]
    }) ?? [],
    gold_weight_grams: product?.gold_weight_grams == null ? '' : String(product.gold_weight_grams),
    making_charge: String(product?.making_charge ?? '0'), stock: product?.stock ?? 0,
    status: product?.status ?? 'draft', label: product?.label ?? '',
    sizes: (product?.sizes ?? []).filter((value): value is (typeof productSizeOptions)[number] =>
      (productSizeOptions as readonly string[]).includes(value)),
    colors: [...(product?.colors ?? [])],
    gold_karats: (product?.gold_karats ?? []).filter((value): value is (typeof productKaratOptions)[number] =>
      (productKaratOptions as readonly string[]).includes(value)),
    details: product?.details?.join('\n') ?? '', note: product?.note ?? '',
    images: product?.images.map(({ media_id, url, alt }) => ({ media_id, url, alt })) ?? [],
  }
}

export function productPayload(values: ProductFormValues): ProductWrite {
  if (!values.pricing_type) throw new Error('Choose a price presentation.')
  const { weight_setup, ...fields } = values
  return {
    ...fields, pricing_type: values.pricing_type,
    retail_addition_fixed: '0',
    retail_addition_per_gram: '0',
    retail_addition_percent: '0',
    show_gold_breakdown: false,
    product_type: 'other',
    short_description: '',
    extended_description_markdown: '',
    availability_mode: 'owned_stock',
    supplier_available: false,
    variant_revision: 0,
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
