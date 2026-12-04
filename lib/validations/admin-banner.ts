import { z } from 'zod'
import type { CatalogBanner } from '@/types/catalog'
import type { components } from '@/types/api-schema'

const internalRoute = z.string().trim().max(300).regex(
  /^\/([a-zA-Z0-9?][a-zA-Z0-9/?=&_%#.-]*)?$/,
  'Use an internal destination, such as /shop or /collections.',
)
const imageSchema = z.object({
  media_id: z.string().uuid(),
  alt: z.string().trim().min(1, 'Describe the banner image.').max(300),
  url: z.string().url(),
})

export const bannerFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter a banner title.').max(200),
  description: z.string().trim().min(1, 'Enter a description.').max(5000),
  route: internalRoute,
  is_active: z.boolean(),
  sort_order: z.number().int().min(0).max(2147483647),
  images: z.array(imageSchema).length(1, 'Upload one banner image.'),
})
export const bannerSchema = bannerFormSchema.extend({
  id: z.string().uuid(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
  images: z.array(imageSchema.extend({ position: z.number().int().nonnegative() })).length(1),
})
export const bannerListSchema = z.array(bannerSchema)
export type BannerFormValues = z.infer<typeof bannerFormSchema>

export function bannerFormValues(banner?: CatalogBanner): BannerFormValues {
  return {
    title: banner?.title ?? '', description: banner?.description ?? '', route: banner?.route ?? '/shop',
    is_active: banner?.is_active ?? false, sort_order: banner?.sort_order ?? 0,
    images: banner?.images.map(({ media_id, alt, url }) => ({ media_id, alt, url })) ?? [],
  }
}

export function bannerPayload(values: BannerFormValues): components['schemas']['BannerBody'] {
  return { ...values, images: values.images.map(({ media_id, alt }) => ({ media_id, alt })) }
}

export function filterBanners(banners: CatalogBanner[], search: string, visibility: string) {
  const query = search.trim().toLowerCase()
  return banners.filter((banner) => (!query || banner.title.toLowerCase().includes(query)) && (
    visibility === 'all' || banner.is_active === (visibility === 'active')
  ))
}
