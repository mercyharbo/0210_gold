import { z } from 'zod'
import type { WishlistResponse } from '@/types/account'

const wishlistItem = z.object({
  product_id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  image_url: z.url().nullable(),
  image_alt: z.string().nullable(),
  listed: z.boolean(),
  availability_mode: z.enum(['owned_stock', 'supplier']).nullable(),
  starting_from: z.boolean(),
  available_variants: z.int().nonnegative(),
  available: z.boolean(),
  created_at: z.iso.datetime({ offset: true }),
  display_price: z.object({
    available: z.boolean(),
    currency: z.literal('NGN'),
    amount: z.int().nullable(),
    karat: z.string().nullish(),
    reason: z.string().nullish(),
  }),
})

export const wishlistSchema = z.object({
  items: z.array(wishlistItem),
  total: z.int().nonnegative(),
  page: z.int().positive(),
  page_size: z.int().min(1).max(100),
}) satisfies z.ZodType<WishlistResponse>
