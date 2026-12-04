'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { cartLines, cartProductSnapshot, matchingLine } from '@/lib/commerce/cart'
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
  const availablePieces = goldOption?.available_stock ?? product.stock
  const { items, addItem, isHydrated } = useCart()
  const { toast } = useToast()
  const { execute, loading, error } = useApiRequest<CartQuote, CartQuoteBody>()
  const [quantity, setQuantity] = useState(1)
  const selectionReady =
    productId === product.id &&
    (!product.sizes?.length || Boolean(size)) &&
    (!product.colors?.length || Boolean(color)) &&
    (!product.gold_karats?.length || Boolean(karat)) &&
    (!product.uses_gold_options || Boolean(goldOption && goldOption.available_stock > 0 && validWeight))
  const purchasable =
    selectionReady &&
    isHydrated &&
    !pricePending &&
    price?.available &&
    price.amount !== null &&
    Number(price.amount) > 0 &&
    product.stock > 0 &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= 10000

  async function handleAddToCart() {
    if (!purchasable || loading) return
    const snapshot = cartProductSnapshot(product)
    const selected = {
      product: snapshot,
      quantity,
      selectedSize: size || undefined,
      selectedColor: color || undefined,
      selectedKarat: karat || undefined,
      selectedGoldOptionId: goldOption?.id,
      selectedWeight: rangeWeight !== undefined ? String(rangeWeight) : goldOption ? String(goldOption.weight_grams) : undefined,
      selectedRangeWeight: rangeWeight,
    }
    try {
      const candidate = cartLines([selected])[0]
      const existing = items.find((item) => matchingLine(item, candidate))
      const proposed = existing
        ? items.map((item) => (item === existing ? { ...item, quantity: item.quantity + quantity } : item))
        : [...items, selected]
      const response = await execute('post', '/cart/quote', { items: cartLines(proposed) })
      if (!response.data) return
      addItem(snapshot, quantity, size || undefined, color || undefined, karat || undefined, goldOption?.id, selected.selectedWeight, rangeWeight)
      toast(response.message || 'Your bag was updated.', 'success')
      const line = response.data.items.find((item) => matchingLine(selected, item))
      if (line) trackEcommerce('add_to_cart', [{ ...pricedAnalyticsItem(line), quantity }])
    } catch (failure) {
      if (failure instanceof Error && !('status' in failure)) toast(failure.message, 'error')
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      <p className='flex items-center gap-2 text-sm'>
        <span className={`size-2 rounded-full ${availablePieces > 0 ? 'bg-secondary' : 'bg-gray-400'}`} />
        {availablePieces > 0 ? 'In stock' : 'Out of stock'}
      </p>
      <div className='flex flex-col gap-2'>
        <label htmlFor='product-quantity' className='text-sm'>
          Quantity (pieces)
        </label>
        <Input
          id='product-quantity'
          type='number'
          min={1}
          max={10000}
          step={1}
          value={quantity}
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
          {loading ? 'Checking availability…' : availablePieces > 0 ? 'Add to bag' : 'Out of stock'}
          <ArrowUpRight data-icon='inline-end' />
        </Button>
        <WishlistButton product={product} />
      </div>
      {!selectionReady && (
        <p className='text-xs'>Select each available option before adding this piece.</p>
      )}
      {product.is_gold_karat_priced && <p className='text-xs leading-5'>Prices depend on the selected carat and weight and may change with the gold market. Your total is confirmed at checkout.</p>}
      <ApiFeedback error message={error?.message} />
    </div>
  )
}
