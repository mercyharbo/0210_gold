import type { FieldPath, UseFormReturn } from 'react-hook-form'
import type { ApiError } from '@/lib/api/client'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function productErrorPath(path: string, values: ProductFormValues) {
  const field = path.replace(/^body\./, '').replace(/\[(\d+)\]/g, '.$1')
  if (field === 'expected_stock') return values.uses_variants ? 'variants' : 'stock'
  if (/^(variants|gold_options)\.\d+(\.id)?$/.test(field)) return field.split('.')[0]
  if (field === 'variant_revision') return 'variants'
  if (field === 'gold_karats' && values.uses_gold_options) return 'gold_options'
  if (field === 'price' && values.uses_gold_options) return 'gold_options'
  if (/^key_highlights\.\d+$/.test(field)) return field + '.text'
  if (field.startsWith('related_product_ids.')) return 'related_product_ids'
  return field.replace(/\.expected_stock$/, '.stock')
}

export function applyProductErrors(
  form: UseFormReturn<ProductFormValues>,
  values: ProductFormValues,
  error: ApiError,
) {
  if (error.code === 'CATEGORY_SKU_REQUIRED' && !error.fieldErrors?.category_id) {
    form.setError('category_id', { message: error.message }, { shouldFocus: true })
  }
  if (error.fieldErrors) {
    let focus = true
    for (const [path, messages] of Object.entries(error.fieldErrors)) {
      const name = productErrorPath(path, values)
      if (!Object.hasOwn(values, name.split('.')[0])) continue
      form.setError(name as FieldPath<ProductFormValues>, { message: messages.join(' ') }, { shouldFocus: focus })
      if (focus && name === 'images') document.getElementById('product-images-button')?.focus()
      focus = false
    }
  }
}
