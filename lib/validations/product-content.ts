import { z } from 'zod'

export const PRODUCT_TYPES = ['jewellery', 'clothing', 'footwear', 'bag', 'accessory', 'other'] as const
export const PRODUCT_AUDIENCES = ['women', 'men', 'unisex', 'children'] as const

export const DIMENSION_PATTERN = /^\d{1,9}(?:\.\d{1,3})?$/
export const OPTIONAL_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function validPositiveDecimal(value: string): boolean {
  if (!value.trim()) return true
  if (!DIMENSION_PATTERN.test(value.trim())) return false

  return Number(value.trim()) > 0
}

export const optionalDimensionSchema = z
  .string()
  .refine(validPositiveDecimal, 'Enter a positive number with up to 3 decimal places.')

export const optionalGuideIdSchema = z
  .string()
  .refine((value) => !value || OPTIONAL_UUID_PATTERN.test(value), 'Choose a valid guide.')

export const productContentShape = {
  product_type: z.enum(PRODUCT_TYPES),
  audiences: z
    .array(z.enum(PRODUCT_AUDIENCES))
    .max(4, 'Select up to 4 audiences.')
    .refine((items) => new Set(items).size === items.length, 'Choose each audience only once.'),
  short_description: z.string().max(500, 'Use at most 500 characters.'),
  extended_description_markdown: z.string().max(30000, 'Use at most 30,000 characters.'),
  key_highlights: z
    .array(
      z.object({
        text: z
          .string()
          .trim()
          .min(1, 'Enter a highlight or remove this row.')
          .max(300, 'Each highlight must be 300 characters or fewer.'),
      }),
    )
    .max(20, 'Add at most 20 highlights.'),
  material: z.string().max(300, 'Use at most 300 characters.'),
  length_mm: optionalDimensionSchema,
  width_mm: optionalDimensionSchema,
  height_mm: optionalDimensionSchema,
  authenticity_information: z.string().max(5000, 'Use at most 5,000 characters.'),
  care_guide_id: optionalGuideIdSchema,
  size_guide_id: optionalGuideIdSchema,
  authenticity_guide_id: optionalGuideIdSchema,
  related_product_ids: z
    .array(z.string().uuid('Choose valid related products.'))
    .max(12, 'Select at most 12 related products.')
    .refine((items) => new Set(items).size === items.length, 'Choose each related product only once.'),
}
