import { CatalogPriceLabel } from '@/components/catalog/price'
import type { WishlistItem } from '@/types/account'
import type { CatalogPage } from '@/types/catalog'
import type { ShopCardSelection } from '@/lib/catalog/shop-card-selection'

type CardProduct = CatalogPage['items'][number] | WishlistItem

function availabilityLabel(product: CardProduct) {
  if ('product_id' in product) {
    if (!product.available) {
      return 'Currently unavailable'
    }
    return product.availability_mode === 'supplier' ? 'Available to order' : 'In stock'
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

export function ProductCardOffer({ product, selection }: {
  product: CardProduct
  selection?: ShopCardSelection
}) {
  const price = product.display_price
  const hasPrice = price?.available === true && price.currency === 'NGN' &&
    typeof price.amount === 'number' && Number.isSafeInteger(price.amount) && price.amount > 0
  const status = selection?.unavailable ? 'Selection unavailable' : availabilityLabel(product)
  const soldOut = 'product_id' in product ? !product.available : product.in_stock === false

  return (
    <>
      {hasPrice && (
        <p className='text-sm font-medium'>
          <CatalogPriceLabel
            price={price}
            starting={'product_id' in product ? product.starting_from : product.pricing_type === 'starting_from'}
          />
        </p>
      )}
      {'product_id' in product && product.available && product.available_variants > 0 && (
        <p className='text-xs text-gray-700'>
          {product.available_variants} {product.available_variants === 1 ? 'variant' : 'variants'} available
        </p>
      )}
      {selection?.description && (
        <p className='text-xs text-gray-700'>{selection.description}</p>
      )}
      {!hasPrice && !soldOut && !selection?.unavailable ? (
        <p className='text-xs text-gray-700'>Price currently unavailable</p>
      ) : status && (
        <p className='text-xs font-medium text-gray-700'>{status}</p>
      )}
    </>
  )
}
