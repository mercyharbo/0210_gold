import { z } from 'zod'
import { productColorOptions } from '@/lib/products/product-options'
import type { components } from '@/types/api-schema'

type Schemas = components['schemas']
type Product = Schemas['SaleProduct']
type Choice = Schemas['GoldOptionData']
type Variant = Schemas['VariantData']
const stock = z.number().int().nonnegative()
const karat = z.string().regex(/^(?:[1-9]|1[0-9]|2[0-4])k$/)
const weight = z.string().regex(/^\d{1,9}(?:\.\d{1,3})?$/).refine((v) => Number(v) > 0)
const text = z.string().trim().min(1)

const goldOption = z.object({
  id: z.uuid(),
  karat,
  weight_grams: weight,
  max_weight_grams: z.number().int().min(1).max(999999999).nullish(),
  available_stock: stock,
  supplier_available: z.boolean(),
}) satisfies z.ZodType<Pick<Choice, 'id' | 'karat' | 'weight_grams' | 'max_weight_grams' | 'available_stock' | 'supplier_available'>>

const variant = z.object({
  id: z.uuid(),
  sku: text,
  size: text.nullish(),
  color: z.enum(productColorOptions).nullish(),
  available: z.boolean(),
  available_stock: stock,
  image_ids: z.array(z.uuid()).default([]),
  price: z.string().regex(/^[1-9]\d{0,13}(?:\.00)?$/),
}).refine((row) => Boolean(row.size || row.color)) satisfies z.ZodType<Omit<Variant, 'stock'>>

const product = z.object({
  id: z.uuid(),
  name: text,
  slug: text,
  sku: text.nullish(),
  status: z.literal('active'),
  availability_mode: z.enum(['owned_stock', 'supplier']),
  supplier_available: z.boolean(),
  available_stock: stock.nullable(),
  variant_revision: stock,
  variants: z.array(variant).default([]),
  uses_gold_options: z.boolean(),
  gold_options: z.array(goldOption).default([]),
  is_gold_karat_priced: z.boolean(),
  gold_weight_grams: weight.nullish(),
  gold_karats: z.array(karat).default([]),
  sizes: z.array(text).default([]),
  colors: z.array(z.enum(productColorOptions)).default([]),
  images: z.array(z.object({ media_id: z.uuid(), url: z.httpUrl(), alt: text })),
  display_price: z.object({ currency: z.literal('NGN'), available: z.boolean(), amount: stock.nullable() }),
}).refine((item) =>
  (item.availability_mode === 'supplier') === (item.available_stock === null) &&
  item.uses_gold_options === Boolean(item.gold_options.length) &&
  (item.variant_revision > 0) === Boolean(item.variants.length) &&
  !(item.variants.length && item.gold_options.length),
)

type LookupProduct = Pick<Product,
  'id' | 'name' | 'slug' | 'sku' | 'status' | 'availability_mode' | 'supplier_available' | 'available_stock' |
  'variant_revision' | 'uses_gold_options' | 'is_gold_karat_priced' | 'gold_weight_grams' | 'gold_karats' | 'sizes' | 'colors'
>

export const saleProductsSchema = z.object({
  items: z.array(product),
  total: stock,
  page: stock.positive(),
  page_size: stock.positive().max(100),
}) satisfies z.ZodType<Omit<Schemas['SaleProductPage'], 'items'> & { items: LookupProduct[] }>

export type SaleProducts = z.infer<typeof saleProductsSchema>
export type SaleProduct = SaleProducts['items'][number]
