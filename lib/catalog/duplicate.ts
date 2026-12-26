import { productFormValues, type ProductFormValues } from '@/lib/validations/admin-product'
import { categoryFormValues, type CategoryFormValues } from '@/lib/validations/admin-category'
import type { CatalogCategory, CatalogProduct } from '@/types/catalog'

function copyName(name: string, limit: number) {
  return `${name.slice(0, limit - 7).trimEnd()} (copy)`
}

function copySlug(slug: string) {
  return `${slug.slice(0, 175).replace(/-+$/, '')}-copy`
}

export function duplicateProductValues(source: CatalogProduct): ProductFormValues {
  const values = productFormValues(source)

  return {
    ...values,
    name: copyName(source.name, 200),
    slug: copySlug(source.slug),
    status: 'draft',
    stock: 0,
    variant_revision: 0,
    supplier_available: false,
    pricing_type: source.pricing_type === 'price_on_request' ? 'fixed' : values.pricing_type,
    related_product_ids: values.related_product_ids.filter((id) => id !== source.id),
    gold_options: values.gold_options.map((row) => ({
      karat: row.karat,
      weight_grams: row.weight_grams,
      max_weight_grams: row.max_weight_grams,
      stock: 0,
    })),
    variants: values.variants.map((row) => ({
      size: row.size,
      color: row.color,
      price: row.price,
      stock: 0,
      image_ids: [...row.image_ids],
    })),
  }
}

export function duplicateCategoryValues(source: CatalogCategory): CategoryFormValues {
  return {
    ...categoryFormValues(source),
    name: copyName(source.name, 150),
    slug: copySlug(source.slug),
    sku_code: '',
    is_active: false,
    is_featured: false,
  }
}
