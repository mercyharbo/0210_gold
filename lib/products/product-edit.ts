import type { CatalogProduct } from '@/types/catalog'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { productPayload } from './product-payload'
import { productFormValues } from './product-form-values'

export function editVersion(product?: CatalogProduct) {
  if (!product) return ''
  // Include individual stocks even if a sale leaves the product timestamp unchanged.
  return JSON.stringify([product.id, product.updated_at, productFormValues(product)])
}

export function canConvertToVariants(product: CatalogProduct) {
  return product.status === 'draft' && !product.is_gold_karat_priced && !product.uses_gold_options
}

export function editProblem(product: CatalogProduct, values: ProductFormValues) {
  const variants = product.variants ?? []
  const gold = product.gold_options ?? []
  const savedVariants = Boolean(product.variant_revision || variants.length)

  if (savedVariants && !values.uses_variants) {
    return 'Keep the saved variants when editing this product.'
  }
  if (values.uses_variants && !savedVariants) {
    if (!canConvertToVariants(product)) return 'Save a configured-price draft before adding variants.'
    if (product.stock) return 'Use Inventory to reach zero stock before converting to variants.'
  }
  if (values.uses_variants && values.status === 'active' && product.status !== 'active') {
    return 'Leave unpublished variants in draft until storefront purchasing is available.'
  }
  if (values.variant_revision !== (product.variant_revision ?? 0)) return 'Reload the latest variant revision.'
  for (const row of variants) {
    const retained = values.variants.find((item) => item.id === row.id)
    if (!retained && row.stock) return 'Use Inventory to reach zero stock before removing a variant.'
    if (retained && ((retained.size || null) !== (row.size || null) || (retained.color || null) !== (row.color || null))) {
      return 'Keep saved sizes and colours unchanged. Add a new combination instead.'
    }
  }
  if (product.uses_gold_options && !values.uses_gold_options && product.status !== 'draft') {
    return 'Save this gold product as a draft before changing the pricing method.'
  }
  if (values.uses_gold_options) {
    if (values.weight_setup === 'exact' && gold.some((row) => row.max_weight_grams != null)) {
      return 'Saved weight ranges cannot be converted back to exact weights.'
    }
    if (gold.some((row) => row.stock && !values.gold_options.some((item) => item.id === row.id))) {
      return 'Use Inventory to reach zero stock before removing a gold option.'
    }
    for (const row of values.gold_options) {
      const saved = gold.find((item) => item.id === row.id)
      if (row.id && (!saved || saved.karat !== row.karat || Number(saved.weight_grams) !== Number(row.weight_grams))) {
        return 'Keep saved karats and weights unchanged. Add a new option instead.'
      }
    }
  }
  const changed = values.uses_variants
    ? values.variants.some(row => row.stock !== (variants.find(item => item.id === row.id)?.stock ?? 0))
    : values.uses_gold_options
      ? values.gold_options.some(row => row.stock !== (gold.find(item => item.id === row.id)?.stock ?? 0))
      : values.stock !== product.stock
  if (changed || (product.stock && Boolean(product.uses_gold_options) !== values.uses_gold_options)) {
    return 'Use Inventory to adjust stock before editing this product.'
  }
  return null
}

export function editPayload(product: CatalogProduct, values: ProductFormValues) {
  const payload = productPayload(values)
  if (!product.uses_gold_options && !values.uses_gold_options && !product.variant_revision) {
    payload.expected_stock = product.stock
  }
  // Preserve legacy detail entries containing embedded newlines on unrelated edits.
  if (values.details === product.details?.join('\n')) payload.details = [...product.details]
  if (product.extended_description_markdown && values.extended_description_markdown === product.extended_description_markdown) {
    payload.extended_description_markdown = product.extended_description_markdown
  }
  return payload
}
