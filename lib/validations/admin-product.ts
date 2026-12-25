import { z } from 'zod'
import type { components } from '@/types/api-schema'
import type { CatalogProduct } from '@/types/catalog'
import { productColorOptions, productKaratOptions, productSizeOptions } from '@/lib/products/product-options'
import type { ProductFormValues } from './admin-product-schema'
export { productFormSchema, type ProductFormValues } from './admin-product-schema'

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
      size: z.enum(productSizeOptions).nullable().catch(null).parse(row.size ?? null),
      color: z.enum(productColorOptions).nullable().catch(null).parse(row.color ?? null),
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
