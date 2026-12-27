import { z } from 'zod'
import { productColorOptions, productLabelOptions, isSupportedSize } from '@/lib/products/product-options'
import { productContentShape } from './product-content'
import { GOLD_KARAT_PATTERN, GOLD_WEIGHT_PATTERN, goldOptionRowSchema, validateGoldOptions } from './product-gold-options'
import { validateVariants, variantRowSchema } from './product-variants'

const MONEY_PATTERN = /^\d{1,14}(?:\.\d{1,2})?$/

export const productFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a product name.').max(200),
  slug: z.string().max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase words separated by hyphens.'),
  description: z.string().trim().min(1, 'Enter a description.').max(20000),
  category_id: z.string().min(1, 'Choose a category.'),
  pricing_type: z.enum(['', 'fixed', 'starting_from']),
  price: z.string(),
  is_gold_karat_priced: z.boolean(),
  uses_gold_options: z.boolean(),
  uses_variants: z.boolean(),
  variant_structure: z.enum(['size', 'color', 'both']),
  variant_revision: z.number().int().nonnegative(),
  variants: z.array(variantRowSchema).max(100, 'Add at most 100 variants.'),
  weight_setup: z.enum(['exact', 'range']),
  gold_options: z.array(goldOptionRowSchema).max(100),
  gold_weight_grams: z.string(),
  making_charge: z.string().regex(MONEY_PATTERN, 'Enter a non-negative NGN amount with up to 2 decimal places.'),
  retail_addition_fixed: z.string().regex(MONEY_PATTERN, 'Enter a non-negative NGN amount with up to 2 decimal places.'),
  retail_addition_per_gram: z.string().regex(MONEY_PATTERN, 'Enter a non-negative NGN amount with up to 2 decimal places.'),
  retail_addition_percent: z.string().regex(MONEY_PATTERN, 'Enter a percentage between 0 and 100.').refine((v) => Number(v) <= 100, 'Enter a percentage between 0 and 100.'),
  show_gold_breakdown: z.boolean(),
  availability_mode: z.enum(['owned_stock', 'supplier']),
  supplier_available: z.boolean(),
  stock: z.number().int('Enter a whole stock count.').nonnegative('Stock cannot be negative.').max(2147483647),
  status: z.enum(['draft', 'active', 'archived']),
  label: z.enum(['', ...productLabelOptions]),
  sizes: z.array(z.string().refine(isSupportedSize, 'Choose a supported size.')),
  colors: z.array(z.enum(productColorOptions)),
  gold_karats: z.array(z.string().regex(GOLD_KARAT_PATTERN, 'Choose valid karats (1Kâ€“24K).')),
  details: z.string(),
  note: z.string().max(5000),
  images: z.array(z.object({
    media_id: z.string().uuid(),
    url: z.string().url(),
    alt: z.string().trim().min(1, 'Describe this image.').max(300),
  })).max(8, 'Use at most 8 images.'),
  ...productContentShape,
}).superRefine((values, context) => {
  const addIssue = (path: (string | number)[], message: string) => context.addIssue({ code: 'custom', path, message })
  const invalid = (field: keyof typeof values, message: string) => addIssue([field], message)

  if (values.is_gold_karat_priced && [
    values.making_charge, values.retail_addition_fixed, values.retail_addition_percent, values.retail_addition_per_gram,
  ].some((charge) => Number(charge) !== 0)) {
    invalid('making_charge', 'Clear the previous charges before saving. Selling rates already include them.')
  }

  if (!values.pricing_type) invalid('pricing_type', 'Choose supported price presentation before saving.')

  if (values.uses_variants && (values.is_gold_karat_priced || values.uses_gold_options || values.gold_karats.length > 0)) {
    invalid('uses_variants', 'Choose either product variants or gold pricing.')
  }

  if (values.uses_gold_options && !values.is_gold_karat_priced) {
    invalid('uses_gold_options', 'Select gold pricing to use gold options.')
  }

  if (values.uses_variants) {
    const galleryIds = new Set(values.images.map((img) => img.media_id))
    validateVariants(values.variants, values.variant_structure, galleryIds, addIssue)
    if (values.variant_revision === 0 && values.status !== 'draft') {
      invalid('status', 'Variant products must be saved as Draft until storefront variant purchasing is enabled.')
    }
  } else if (!values.is_gold_karat_priced) {
    if (!MONEY_PATTERN.test(values.price) || Number(values.price) <= 0) {
      invalid('price', 'Enter a positive NGN price with up to 2 decimal places.')
    }
    if (values.gold_weight_grams && (!GOLD_WEIGHT_PATTERN.test(values.gold_weight_grams) || Number(values.gold_weight_grams) <= 0)) {
      invalid('gold_weight_grams', 'Enter a positive weight or leave it blank.')
    }
  } else if (values.uses_gold_options) {
    validateGoldOptions(values.gold_options, values.weight_setup, addIssue)
  } else {
    if (!GOLD_WEIGHT_PATTERN.test(values.gold_weight_grams) || Number(values.gold_weight_grams) <= 0) {
      invalid('gold_weight_grams', 'Enter a positive weight with up to 3 decimal places.')
    }
    if (!values.gold_karats.length) invalid('gold_karats', 'Choose at least one karat for gold-rate pricing.')
  }

  if (
    !values.uses_variants &&
    values.pricing_type === 'starting_from' &&
    (!values.is_gold_karat_priced || (!values.uses_gold_options && values.gold_karats.length < 2))
  ) {
    invalid('pricing_type', 'Starting from requires gold-rate pricing and at least two karats.')
  }

  if (values.status === 'active' && !values.images.length) {
    invalid('images', 'Published products require an image.')
  }

  for (const name of ['sizes', 'colors', 'gold_karats'] as const) {
    if (new Set(values[name]).size !== values[name].length) invalid(name, 'Choose each option only once.')
  }

  const details = values.details.split('\n').map((line) => line.trim()).filter(Boolean)
  if (details.length > 30 || details.some((line) => line.length > 500)) {
    invalid('details', 'Use up to 30 details, each no longer than 500 characters.')
  }
})

export type ProductFormValues = z.infer<typeof productFormSchema>
