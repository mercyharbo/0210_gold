import { z } from 'zod'
import { isSupportedSize, productColorOptions } from '@/lib/products/product-options'

export const WHOLE_NGN_PATTERN = /^\d{1,14}$/
export const MAX_VARIANT_STOCK = 2147483647

export const variantRowSchema = z.object({
  id: z.string().uuid().optional(),
  size: z.string().optional(),
  color: z.enum(productColorOptions).or(z.literal('')).optional(),
  price: z
    .string()
    .trim()
    .regex(WHOLE_NGN_PATTERN, 'Enter a positive whole NGN amount.')
    .refine((value) => Number(value) > 0, 'Enter a positive whole NGN amount.'),
  stock: z
    .number()
    .int('Enter a whole stock count.')
    .nonnegative('Stock cannot be negative.')
    .max(MAX_VARIANT_STOCK, 'Stock exceeds the supported count.'),
  image_ids: z
    .array(z.string().uuid('Choose valid gallery images.'))
    .max(8, 'Select at most 8 images per variant.')
    .refine((items) => new Set(items).size === items.length, 'Choose each variant image only once.'),
})

export type VariantFormRow = z.infer<typeof variantRowSchema>
export type VariantStructure = 'size' | 'color' | 'both'

export function validateVariants(
  rows: VariantFormRow[],
  structure: VariantStructure,
  galleryIds: Set<string>,
  addIssue: (path: (string | number)[], message: string) => void,
) {
  if (!rows.length) {
    addIssue(['variants'], 'Add at least one variant.')
    return
  }

  if (rows.length > 100) {
    addIssue(['variants'], 'Add at most 100 variants.')
    return
  }

  const seen = new Set<string>()
  let totalStock = 0

  rows.forEach((row, index) => {
    const size = structure === 'color' ? '' : (row.size ?? '').trim().toLowerCase()
    const color = structure === 'size' ? '' : (row.color ?? '').trim()

    if ((structure === 'size' || structure === 'both') && !size) {
      addIssue(['variants', index, 'size'], 'Choose or enter a supported size.')
    } else if (size && !isSupportedSize(size)) {
      addIssue(['variants', index, 'size'], 'Use a supported size (XS–XXL, one size, or numeric e.g. 7.5).')
    }

    if ((structure === 'color' || structure === 'both') && !color) {
      addIssue(['variants', index, 'color'], 'Choose a colour.')
    }

    const key = `${size}|${color}`

    if ((size || color) && seen.has(key)) {
      addIssue(['variants', index, structure === 'color' ? 'color' : 'size'], 'Each size and colour combination must be unique.')
    }

    seen.add(key)
    totalStock += row.stock

    if (row.image_ids.some((id) => !galleryIds.has(id))) {
      addIssue(['variants', index, 'image_ids'], 'Choose variant images from this product gallery.')
    }
  })

  if (totalStock > MAX_VARIANT_STOCK) {
    addIssue(['variants'], 'Combined variant stock exceeds the supported count.')
  }
}
