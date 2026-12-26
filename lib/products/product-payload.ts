import type { ProductFormValues, ProductWrite } from '@/lib/validations/admin-product'

function optionalText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed || null
}


export function productPayload(values: ProductFormValues): ProductWrite {
  if (!values.pricing_type) throw new Error('Choose a price presentation.')

  const isVariants = values.uses_variants
  const isGold = !isVariants && values.is_gold_karat_priced
  const isGoldOptions = isGold && values.uses_gold_options
  const highlights = values.key_highlights.map((row) => row.text.trim()).filter(Boolean)

  const variants = isVariants
    ? values.variants.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        size: values.variant_structure === 'color' ? null : (row.size?.trim().toLowerCase() || null),
        color: values.variant_structure === 'size' ? null : (row.color || null),
        price: row.price.trim(),
        stock: row.stock,
        image_ids: [...row.image_ids],
      }))
    : []

  const goldOptions = isGoldOptions
    ? values.gold_options.map((row) => ({
        ...(row.id ? { id: row.id, expected_stock: row.expected_stock } : {}),
        karat: row.karat,
        weight_grams: values.weight_setup === 'range' ? '1' : row.weight_grams.trim(),
        ...(values.weight_setup === 'range' && row.max_weight_grams !== undefined
          ? { max_weight_grams: row.max_weight_grams }
          : {}),
        stock: row.stock,
      }))
    : []

  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
    category_id: values.category_id,
    product_type: values.product_type,
    audiences: [...new Set(values.audiences)],
    description: values.description.trim(),
    short_description: values.short_description.trim(),
    extended_description_markdown: values.extended_description_markdown.trim(),
    key_highlights: highlights,
    material: optionalText(values.material),
    length_mm: optionalText(values.length_mm),
    width_mm: optionalText(values.width_mm),
    height_mm: optionalText(values.height_mm),
    authenticity_information: optionalText(values.authenticity_information),
    care_guide_id: optionalText(values.care_guide_id),
    size_guide_id: optionalText(values.size_guide_id),
    authenticity_guide_id: optionalText(values.authenticity_guide_id),
    related_product_ids: [...new Set(values.related_product_ids)],
    pricing_type: values.pricing_type,
    price: isGold || isVariants ? null : optionalText(values.price),
    availability_mode: values.availability_mode,
    supplier_available: values.availability_mode === 'supplier' ? values.supplier_available : false,
    stock: isGoldOptions || isVariants ? 0 : values.stock,
    status: values.status,
    label: values.label || null,
    sizes: isVariants ? [] : [...values.sizes],
    colors: isVariants ? [] : [...values.colors],
    gold_karats: isGoldOptions
      ? [...new Set(goldOptions.map((row) => row.karat))]
      : isVariants ? [] : [...values.gold_karats],
    gold_weight_grams: isGoldOptions || isVariants ? null : optionalText(values.gold_weight_grams),
    making_charge: isGold && !isGoldOptions ? values.making_charge.trim() : '0',
    retail_addition_fixed: isGold ? values.retail_addition_fixed.trim() || '0' : '0',
    retail_addition_per_gram: isGold ? values.retail_addition_per_gram.trim() || '0' : '0',
    retail_addition_percent: isGold ? values.retail_addition_percent.trim() || '0' : '0',
    show_gold_breakdown: isGold && values.show_gold_breakdown,
    is_gold_karat_priced: isGold,
    uses_gold_options: isGoldOptions,
    gold_options: goldOptions,
    variants,
    variant_revision: values.variant_revision,
    details: values.details.split('\n').map((line) => line.trim()).filter(Boolean),
    note: optionalText(values.note),
    images: values.images.map(({ media_id, alt }) => ({ media_id, alt: alt.trim() })),
  }
}
