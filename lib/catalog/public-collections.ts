import { z } from 'zod'
import type { components } from '@/types/api-schema'
import { isSupportedSize, productColorOptions } from '@/lib/products/product-options'
import type { CollectionOptions } from './collection'

export const collectionOptionsSchema = z.object({
  sizes: z.array(z.string().refine(isSupportedSize)),
  colors: z.array(z.enum(productColorOptions)),
  gold_karats: z.array(z.string().regex(/^(?:[1-9]|1\d|2[0-4])k$/)),
}) satisfies z.ZodType<CollectionOptions>

type PublicCategory = components['schemas']['PublicCategory']
export type CollectionCardData = Pick<PublicCategory,
  'id' | 'name' | 'slug' | 'category_type' | 'is_active' | 'is_featured' | 'description'
> & {
  product_count?: PublicCategory['product_count']
  images: Pick<PublicCategory['images'][number], 'url' | 'alt'>[]
}

const collectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  slug: z.string().max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  category_type: z.enum(['Fashion', 'Gold', 'Accessories', 'Bags', 'Footwear', 'Modest Wear']),
  is_active: z.boolean(),
  is_featured: z.boolean(),
  description: z.string().trim().nullish(),
  product_count: z.number().int().nonnegative().optional(),
  images: z.array(z.object({ url: z.string().url(), alt: z.string().trim() })).max(1),
}) satisfies z.ZodType<CollectionCardData>

export function publicCollections(data: unknown): CollectionCardData[] {
  return z.array(collectionSchema).parse(data).filter((category) => category.is_active)
}
