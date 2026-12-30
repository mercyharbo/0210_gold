import { formatKaratLabel } from '@/lib/products/product-options'
import type { CatalogPage } from '@/types/catalog'
import type { BrowseQuery } from './browse-query'

type ListProduct = CatalogPage['items'][number]

export type ShopCardSelection = {
  description: string
  unavailable: boolean
  images?: ListProduct['images']
}

export function shopCardSelection(product: ListProduct, query: BrowseQuery): ShopCardSelection | undefined {
  if (product.variants?.length) {
    const matches = product.variants.filter((variant) =>
      (!query.size || query.size === variant.size) && (!query.color || query.color === variant.color),
    )
    const available = matches.filter((variant) => variant.available)
    const filtered = Boolean(query.size || query.color)
    const preferred = filtered ? available[0] ?? matches[0] : undefined
    const images = preferred?.image_ids?.flatMap((id) =>
      product.images.filter((image) => image.media_id === id),
    )
    const dimensions = [
      query.size && (query.size === 'one size' ? 'One size' : 'Size ' + query.size.toUpperCase()),
      query.color && query.color[0].toUpperCase() + query.color.slice(1),
    ].filter(Boolean)

    return {
      description: filtered ? dimensions.join(' · ') : matches.length === 1 ? '1 option' : matches.length + ' options',
      unavailable: filtered && !available.length,
      images: images?.length ? images : undefined,
    }
  }

  if (product.is_gold_karat_priced && product.gold_karats?.length) {
    const karats = query.gold_karat ? [query.gold_karat] : product.gold_karats
    const available = product.gold_options?.some((option) =>
      option.karat === query.gold_karat &&
      (product.availability_mode === 'supplier' ? option.supplier_available : option.available_stock > 0),
    )

    return {
      description: karats.map(formatKaratLabel).join(' · '),
      unavailable: Boolean(query.gold_karat && product.uses_gold_options && !available),
    }
  }
}
