import { CatalogPriceLabel } from '@/components/catalog/price'
import type { WishlistItem } from '@/types/account'
import type { CatalogPage } from '@/types/catalog'

type CardProduct = CatalogPage['items'][number] | WishlistItem

function availabilityLabel(product: CardProduct) {
  if ('product_id' in product) {
    return product.available ? null : 'Currently unavailable'
  }

  // Older cached responses lack the reservation-aware flag.
  if (typeof product.in_stock !== 'boolean') {
    return 'Check availability'
  }

  if (product.availability_mode === 'supplier') {
    return product.in_stock ? 'Available to order' : 'Currently unavailable'
  }

  return product.in_stock ? 'In stock' : 'Out of stock'
}

export function ProductCardOffer({ product }: { product: CardProduct }) {
  const price = product.display_price
  const hasPrice = price?.available === true && price.currency === 'NGN' &&
    typeof price.amount === 'number' && Number.isSafeInteger(price.amount) && price.amount > 0
  const status = availabilityLabel(product)
  const soldOut = 'product_id' in product ? !product.available : product.in_stock === false

  return (
    <>
      {hasPrice && (
        <p className='text-sm font-medium'>
          <CatalogPriceLabel
            price={price}
            starting={'pricing_type' in product && product.pricing_type === 'starting_from'}
          />
        </p>
      )}
      {!hasPrice && !soldOut ? (
        <p className='text-xs text-gray-700'>Price currently unavailable</p>
      ) : status && (
        <p className='text-xs font-medium text-gray-700'>{status}</p>
      )}
    </>
  )
}
