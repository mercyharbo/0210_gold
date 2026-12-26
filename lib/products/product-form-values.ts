import type { ProductFormValues } from '@/lib/validations/admin-product'
import { GOLD_KARAT_PATTERN } from '@/lib/validations/product-gold-options'
import type { CatalogProduct } from '@/types/catalog'

function inferVariantStructure(product?: CatalogProduct): 'size' | 'color' | 'both' {
  const first = product?.variants?.[0]
  if (!first) return 'both'
  if (first.size && first.color) return 'both'
  if (first.size) return 'size'
  return 'color'
}

export function productFormValues(product?: CatalogProduct): ProductFormValues {
  const variants = product?.variants ?? []
  const hasVariants = variants.length > 0

  return {
    name: product?.name ?? '',
    slug: product?.slug ?? '',
    description: product?.description ?? '',
    category_id: product?.category_id ?? '',
    pricing_type: product?.pricing_type === 'price_on_request' ? '' : (product?.pricing_type ?? 'fixed'),
    price: product?.price == null ? '' : String(product.price),
    is_gold_karat_priced: product?.is_gold_karat_priced ?? false,
    uses_gold_options: product?.uses_gold_options ?? false,
    uses_variants: hasVariants,
    variant_structure: inferVariantStructure(product),
    variant_revision: product?.variant_revision ?? 0,
    variants: variants.map((row) => ({
      id: row.id,
      size: row.size ?? '',
      color: row.color ?? '',
      price: String(row.price),
      stock: row.stock,
      image_ids: [...(row.image_ids ?? [])],
    })),
    weight_setup: product?.uses_gold_options && product.gold_options?.every((row) => row.max_weight_grams == null) ? 'exact' : 'range',
    gold_options: product?.gold_options?.map((row) => ({
      id: row.id,
      karat: row.karat,
      weight_grams: String(row.weight_grams),
      stock: row.stock,
      expected_stock: row.stock,
      max_weight_grams: row.max_weight_grams ?? undefined,
    })) ?? [],
    gold_weight_grams: product?.gold_weight_grams == null ? '' : String(product.gold_weight_grams),
    making_charge: String(product?.making_charge ?? '0'),
    retail_addition_fixed: String(product?.retail_addition_fixed ?? '0'),
    retail_addition_per_gram: String(product?.retail_addition_per_gram ?? '0'),
    retail_addition_percent: String(product?.retail_addition_percent ?? '0'),
    show_gold_breakdown: product?.show_gold_breakdown ?? false,
    availability_mode: product?.availability_mode ?? 'owned_stock',
    supplier_available: product?.supplier_available ?? false,
    stock: product?.stock ?? 0,
    status: product?.status ?? 'draft',
    label: product?.label ?? '',
    sizes: [...(product?.sizes ?? [])],
    colors: [...(product?.colors ?? [])],
    gold_karats: (product?.gold_karats ?? []).filter((value) => GOLD_KARAT_PATTERN.test(value)),
    details: product?.details?.join('\n') ?? '',
    note: product?.note ?? '',
    images: product?.images.map(({ media_id, url, alt }) => ({ media_id, url, alt })) ?? [],
    product_type: product?.product_type ?? 'other',
    audiences: [...(product?.audiences ?? [])],
    short_description: product?.short_description ?? '',
    extended_description_markdown: product?.extended_description_markdown ?? '',
    key_highlights: (product?.key_highlights ?? []).map((text) => ({ text })),
    material: product?.material ?? '',
    length_mm: product?.length_mm == null ? '' : String(product.length_mm),
    width_mm: product?.width_mm == null ? '' : String(product.width_mm),
    height_mm: product?.height_mm == null ? '' : String(product.height_mm),
    authenticity_information: product?.authenticity_information ?? '',
    care_guide_id: product?.care_guide_id ?? '',
    size_guide_id: product?.size_guide_id ?? '',
    authenticity_guide_id: product?.authenticity_guide_id ?? '',
    related_product_ids: [...(product?.related_product_ids ?? [])],
  }
}
