'use client'

import Image from 'next/image'
import Link from '@/components/storefront/navigation-link'
import { Minus, Plus } from 'lucide-react'

import { priceChanged } from '@/lib/commerce/cart-review'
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
  pending,
}: {
  item: CartItem
  pricing?: PricedCartLine
  fieldError?: string
  pending: boolean
}) {
  const { updateQuantity, removeItem } = useCart()
  const { toast } = useToast()
  const { product, selectedSize, selectedColor, selectedKarat, selectedGoldOptionId } = item

  const weight = pricing?.weight_grams ?? item.selectedRangeWeight ?? item.selectedWeight
  const path = '/products/' + encodeURIComponent(pricing?.slug || product.slug)
  const name = pricing?.name || product.name
  const placeholder = pending ? 'Checking…' : 'Price unavailable'
  const selectedOptions = [selectedKarat?.toUpperCase(), weight ? `${weight} g` : null, selectedColor, selectedSize].filter(Boolean).join(' / ')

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
          href={path}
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
              href={path}
              className='break-words text-sm font-semibold hover:text-primary'
            >
              {name}
            </Link>

            {selectedOptions && <p className='wrap-anywhere text-xs font-medium text-gray-700'>{selectedOptions}</p>}
            {priceChanged(item, pricing) && (
              <p className='text-sm font-medium text-primary'>
                Price changed from {formatServerMoney(item.reviewedUnitPrice)} per piece
              </p>
            )}
            <p className='wrap-anywhere text-sm font-medium text-gray-800'>
              {pricing ? formatServerMoney(pricing.unit_price) : placeholder}
            </p>
            {pricing?.availability_mode === 'supplier' && (
              <p className='text-xs text-gray-700'>Subject to confirmation after payment</p>
            )}
          </div>

          <Button
            type='button'
            variant='link'
            onClick={handleRemoveCartProduct}
            aria-label={`Remove ${name} from your bag`}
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
          aria-label={`Decrease ${name} quantity`}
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
          aria-label={`Increase ${name} quantity`}
          className='size-11 rounded-none hover:bg-gray-100'
        >
          <Plus />
        </Button>
      </div>

      <p className='min-w-0 justify-self-start wrap-anywhere text-sm font-medium'>
        {pricing ? formatServerMoney(pricing.line_total) : placeholder}
      </p>
      {fieldError && (
        <div className='col-span-full flex flex-wrap gap-3 text-sm'>
          <p role='alert' className='text-destructive'>{fieldError}</p>
          <Link href={path} className='underline underline-offset-4'>Review options</Link>
        </div>
      )}
    </li>
  )
}
