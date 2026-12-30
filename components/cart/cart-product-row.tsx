'use client'

import Image from 'next/image'
import Link from '@/components/storefront/navigation-link'
import { Minus, Plus } from 'lucide-react'

import { formatServerMoney } from '@/lib/commerce/money'
import type { PricedCartLine } from '@/types/commerce'
import { Button } from '@/components/ui/button'
import { useCart, type CartItem } from '@/stores/hooks/use-cart'
import { useToast } from '@/stores/hooks/use-toast'
import { trackEcommerce } from '@/lib/analytics/events'
import { cartAnalyticsItem } from '@/lib/analytics/items'

export function CartProductRow({
  item,
  pricing,
  fieldError,
}: {
  item: CartItem
  pricing?: PricedCartLine
  fieldError?: string
}) {
  const { updateQuantity, removeItem } = useCart()
  const { toast } = useToast()
  const { product, selectedSize, selectedColor, selectedKarat, selectedGoldOptionId } = item

  const weight = pricing?.weight_grams ?? item.selectedWeight
  const selectedOptions = [selectedKarat, weight ? `${weight} g` : null, selectedColor, selectedSize].filter(Boolean).join(' / ')

  function handleChangeQuantity(quantity: number) {
    const nextQuantity = Math.max(1, quantity)
    const difference = nextQuantity - item.quantity

    if (!difference || nextQuantity > 10000) {
      return
    }

    updateQuantity(product.id, nextQuantity, selectedSize, selectedColor, selectedKarat, selectedGoldOptionId, item.selectedRangeWeight, item.selectedVariantId)
    trackEcommerce(difference > 0 ? 'add_to_cart' : 'remove_from_cart', [
      cartAnalyticsItem(item, Math.abs(difference), pricing),
    ])
  }

  function handleRemoveCartProduct() {
    removeItem(product.id, selectedSize, selectedColor, selectedKarat, selectedGoldOptionId, item.selectedRangeWeight, item.selectedVariantId)
    trackEcommerce('remove_from_cart', [cartAnalyticsItem(item, item.quantity, pricing)])
    toast('Product removed from your bag.', 'success')
  }

  return (
    <li className='grid min-w-0 grid-cols-2 items-start gap-5 py-6 md:grid-cols-4'>
      <div className='col-span-2 flex min-w-0 gap-4'>
        <Link
          href={`/products/${product.slug}`}
          className='relative h-32 w-24 shrink-0 bg-gray-100 sm:h-40 sm:w-32'
        >
          {product.imageSrc && (
            <Image
              src={product.imageSrc}
              alt={product.imageAlt || product.name}
              fill
              sizes='128px'
              className='object-cover'
            />
          )}
        </Link>

        <div className='flex min-w-0 flex-col items-start justify-between gap-4'>
          <div className='flex flex-col gap-2'>
            <Link
              href={`/products/${product.slug}`}
              className='break-words text-sm font-semibold hover:text-primary'
            >
              {product.name}
            </Link>

            {selectedOptions && <p className='wrap-anywhere text-xs font-medium text-gray-700 capitalize'>{selectedOptions}</p>}
            <p className='wrap-anywhere text-sm text-gray-800 font-medium'>{formatServerMoney(pricing?.unit_price)}</p>
          </div>

          <Button
            type='button'
            variant='link'
            onClick={handleRemoveCartProduct}
            aria-label={`Remove ${product.name} from your bag`}
            className='h-auto p-0 text-xs text-black underline underline-offset-4 hover:text-primary'
          >
            Remove
          </Button>
        </div>
      </div>

      <div className='flex w-fit items-center border border-gray-300'>
        <Button
          type='button'
          variant='ghost'
          disabled={item.quantity <= 1}
          onClick={() => handleChangeQuantity(item.quantity - 1)}
          aria-label={`Decrease ${product.name} quantity`}
          className='size-11 rounded-none hover:bg-gray-100'
        >
          <Minus />
        </Button>

        <span
          aria-live='polite'
          aria-label={`Quantity: ${item.quantity}`}
          className='min-w-8 text-center text-sm'
        >
          {item.quantity}
        </span>

        <Button
          type='button'
          variant='ghost'
          disabled={item.quantity >= 10000}
          onClick={() => handleChangeQuantity(item.quantity + 1)}
          aria-label={`Increase ${product.name} quantity`}
          className='size-11 rounded-none hover:bg-gray-100'
        >
          <Plus />
        </Button>
      </div>

      {fieldError && (
        <p role='alert' className='col-span-full text-sm text-destructive'>
          {fieldError}
        </p>
      )}
      <p className='min-w-0 justify-self-start wrap-anywhere text-sm font-medium'>
        {formatServerMoney(pricing?.line_total)}
      </p>
    </li>
  )
}
