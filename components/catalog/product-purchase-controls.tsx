'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { cartLines, cartProductSnapshot, matchingLine } from '@/lib/commerce/cart'
import { availableQuantity, selectedVariant, selectionImages } from '@/lib/catalog/product-selection'
import { validRangeWeight } from '@/lib/catalog/weight-selection'
import { trackEcommerce } from '@/lib/analytics/events'
import { pricedAnalyticsItem } from '@/lib/analytics/items'
import { useCart } from '@/stores/hooks/use-cart'
import { useStoreProduct } from '@/stores/hooks/use-store-product'
import { useToast } from '@/stores/hooks/use-toast'
import type { CatalogPrice, CatalogProduct } from '@/types/catalog'
import type { CartQuote, CartQuoteBody } from '@/types/commerce'

import { WishlistButton } from './wishlist-button'

export function ProductPurchaseControls({
  product,
  price,
  pricePending,
}: {
  product: CatalogProduct
  price?: CatalogPrice
  pricePending: boolean
}) {
  const { productId, size, color, karat, goldOptionId, weight } = useStoreProduct()
  const goldOption = product.gold_options?.find((option) => option.id === goldOptionId && option.karat === karat)
  const rangeWeight = goldOption?.max_weight_grams != null ? Number(weight) : undefined
  const validWeight = goldOption?.max_weight_grams == null || validRangeWeight(weight, goldOption.max_weight_grams)
  const variant = selectedVariant(product, size, color)
  const availablePieces = availableQuantity(product, variant, goldOption)
  const maximum = Math.min(10000, availablePieces)
  const supplier = product.availability_mode === 'supplier'
  const available = availablePieces > 0 && price?.available !== false
  const status = !available ? 'Currently unavailable' : supplier ? 'Available to order' : 'In stock'
  const { items, addItem, isHydrated } = useCart()
  const { toast } = useToast()
  const { execute, loading, error } = useApiRequest<CartQuote, CartQuoteBody>()
  const [quantity, setQuantity] = useState(1)
  const selectionReady =
    productId === product.id &&
    (!(product.variant_revision || product.variants?.length) || Boolean(variant?.available)) &&
    (!product.sizes?.length || Boolean(size)) &&
    (!product.colors?.length || Boolean(color)) &&
    (!product.gold_karats?.length || Boolean(karat)) &&
    (!product.uses_gold_options || Boolean(goldOption && validWeight))
  const purchasable =
    selectionReady &&
    isHydrated &&
    !pricePending &&
    price?.available &&
    price.amount !== null &&
    Number(price.amount) > 0 &&
    available &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= maximum

  async function handleAddToCart() {
    if (!purchasable || loading) return
    const snapshot = cartProductSnapshot({ ...product, images: selectionImages(product, variant) })
    const selected = {
      product: snapshot,
      quantity,
      selectedVariantId: variant?.id,
      selectedSize: size || undefined,
      selectedColor: color || undefined,
      selectedKarat: karat || undefined,
      selectedGoldOptionId: goldOption?.id,
      selectedWeight: rangeWeight !== undefined ? String(rangeWeight) : goldOption?.weight_grams ?? product.gold_weight_grams ?? undefined,
      selectedRangeWeight: rangeWeight,
    }
    try {
      const candidate = cartLines([selected])[0]
      const existing = items.find((item) => matchingLine(item, candidate))
      const proposed = existing
        ? items.map((item) => (item === existing ? { ...item, quantity: item.quantity + quantity } : item))
        : [...items, selected]
      const response = await execute('post', '/cart/quote', { items: cartLines(proposed) })
      const line = response.data?.items.find(item => matchingLine(selected, item))
      if (!line) {
        toast('Could not confirm this selection. Please try again.', 'failure')
        return
      }
      addItem(
        snapshot, quantity, selected.selectedSize, selected.selectedColor, selected.selectedKarat,
        selected.selectedGoldOptionId, selected.selectedWeight, rangeWeight, selected.selectedVariantId, String(price.amount),
      )
      toast(response.message || 'Your bag was updated.', 'success')
      trackEcommerce('add_to_cart', [{ ...pricedAnalyticsItem(line), quantity }])
    } catch (failure) {
      if (failure instanceof Error && !('status' in failure)) toast(failure.message, 'failure')
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      <p role='status' className='flex items-center gap-2 text-sm font-normal'>
        <span className={`size-2 rounded-full ${available ? 'bg-secondary' : 'bg-gray-400'}`} />
        {status}
      </p>
      <div className='flex flex-col gap-2'>
        <label htmlFor='product-quantity' className='text-sm'>
          Quantity (pieces)
        </label>
        <Input
          id='product-quantity'
          type='number'
          min={1}
          max={maximum || 1}
          step={1}
          value={Number.isNaN(quantity) ? '' : quantity}
          onChange={(event) => setQuantity(event.target.valueAsNumber)}
          disabled={loading}
          className='h-11 w-24 rounded-none'
        />
      </div>
      <div className='flex flex-wrap gap-3'>
        <Button
          type='button'
          onClick={() => {
            void handleAddToCart()
          }}
          disabled={!purchasable || loading}
          className='h-12 flex-1 rounded-none bg-secondary text-secondary-foreground hover:bg-primary'
        >
          {loading ? 'Checking availability…' : available ? 'Add to bag' : 'Unavailable'}
          <ArrowUpRight data-icon='inline-end' />
        </Button>
        <WishlistButton product={product} />
      </div>
      {selectionReady && available && (quantity > maximum || quantity < 1 || !Number.isInteger(quantity)) && (
        <p role='alert' className='text-sm text-destructive'>Choose a whole quantity from 1 to {maximum}.</p>
      )}
      {!selectionReady && (
        <p className='text-xs'>Select each available option before adding this piece.</p>
      )}
      {product.is_gold_karat_priced && <p className='text-xs leading-5'>Prices depend on the selected karat and weight and may change with the gold market. Your total is confirmed at checkout.</p>}
      <ApiFeedback error message={error?.message} />
    </div>
  )
}
