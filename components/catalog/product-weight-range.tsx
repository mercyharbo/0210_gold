'use client'

import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { validRangeWeight } from '@/lib/catalog/weight-selection'
import { useStoreProduct } from '@/stores/hooks/use-store-product'

export function ProductWeightRange({ maximum, unavailable }: { maximum: number; unavailable: boolean }) {
  const { weight, select } = useStoreProduct()
  const valid = validRangeWeight(weight, maximum)
  const value = Number(weight)
  const message = !valid ? `Choose a whole weight from 1 to ${maximum} grams.` : unavailable ? 'This carat is currently sold out.' : ''

  return (
    <fieldset className='flex min-w-0 flex-col gap-3'>
      <legend className='pb-3 text-sm font-medium'>Weight (grams)</legend>
      <div className='flex w-fit items-center'>
        <Button
          type='button'
          variant='outline'
          aria-label='Decrease weight by one gram'
          disabled={unavailable || !valid || value <= 1}
          onClick={() => select({ weight: String(value - 1) })}
          className='size-11 rounded-none'
        >
          <Minus aria-hidden='true' />
        </Button>
        <Input
          id='product-weight'
          type='number'
          aria-label='Weight in grams'
          aria-describedby={message ? 'product-weight-help product-weight-error' : 'product-weight-help'}
          aria-invalid={!valid}
          min={1}
          max={maximum}
          step={1}
          value={weight}
          onChange={(event) => select({ weight: event.target.value })}
          disabled={unavailable}
          className='h-11 w-24 rounded-none text-center'
        />
        <Button
          type='button'
          variant='outline'
          aria-label='Increase weight by one gram'
          disabled={unavailable || !valid || value >= maximum}
          onClick={() => select({ weight: String(value + 1) })}
          className='size-11 rounded-none'
        >
          <Plus aria-hidden='true' />
        </Button>
      </div>
      <p id='product-weight-help' className='text-xs'>Available weights: 1–{maximum} g. Quantity below is the number of pieces.</p>
      {message && (
        <p id='product-weight-error' role='status' className='text-xs text-destructive'>
          {message}
        </p>
      )}
    </fieldset>
  )
}
