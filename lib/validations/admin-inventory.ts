import { z } from 'zod'
import type { InventoryPage } from '@/types/admin-inventory'

const count = z.number().int().nonnegative()
const category = z.object({ name: z.string().min(1), slug: z.string().min(1) })
const quantities = {
  physical: count.nullable(),
  reserved: count.nullable(),
  available: count.nullable(),
}

const option = z.object({
  ...quantities,
  id: z.string().min(1),
  sku: z.string().nullable(),
  size: z.string().nullable(),
  color: z.string().nullable(),
  karat: z.string().regex(/^(?:[1-9]|1[0-9]|2[0-4])k$/).nullable(),
  weight_grams: z.string().regex(/^\d+(?:\.\d+)?$/).nullable(),
  max_weight_grams: count.positive().nullable(),
}).refine((row) => row.karat
  ? row.weight_grams !== null && Number(row.weight_grams) > 0
  : Boolean(row.sku && (row.size || row.color)))

const item = z.object({
  ...quantities,
  id: z.string().min(1),
  name: z.string().min(1),
  sku: z.string().nullable(),
  status: z.enum(['draft', 'active', 'archived']),
  category,
  availability_mode: z.enum(['owned_stock', 'supplier']),
  availability: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'supplier_available', 'supplier_unavailable']),
  options: z.array(option),
}).refine((product) => {
  const supplier = product.availability_mode === 'supplier'
  return supplier === product.availability.startsWith('supplier_') &&
    [product, ...product.options].every((row) =>
      [row.physical, row.reserved, row.available].every((value) => (value === null) === supplier),
    )
})

export const inventorySchema: z.ZodType<InventoryPage> = z.object({
  as_of: z.iso.datetime({ offset: true }),
  categories: z.array(category),
  items: z.array(item),
  page: count.positive(),
  page_size: count.positive().max(100),
  total: count,
  summary: z.object({
    physical: count,
    available: count,
    reserved: count,
    supplier_products: count,
    low_stock_products: count,
    out_of_stock_products: count,
  }),
})
