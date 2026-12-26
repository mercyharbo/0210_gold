'use client'

import Image from 'next/image'
import { useFormContext, useWatch } from 'react-hook-form'
import { FieldError } from '@/components/ui/field'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function VariantImageSelector({ index }: { index: number }) {
  const { control, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const gallery = useWatch({ control, name: 'images' }) ?? []
  const selectedIds = useWatch({ control, name: `variants.${index}.image_ids` }) ?? []

  if (gallery.length === 0) {
    return (
      <p className='text-xs text-gray-500'>
        Upload product images above to assign variant-specific photos. Empty inherits all images.
      </p>
    )
  }

  function toggleImage(mediaId: string) {
    const next = selectedIds.includes(mediaId)
      ? selectedIds.filter((id) => id !== mediaId)
      : [...selectedIds, mediaId]
    setValue(`variants.${index}.image_ids`, next, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <div className='flex flex-col gap-2'>
      <span className='text-xs font-medium text-gray-700'>
        Variant images ({selectedIds.length === 0 ? 'inherits parent gallery' : `${selectedIds.length} selected`})
      </span>
      <div className='flex flex-wrap gap-2'>
        {gallery.map((image, imageIndex) => {
          const order = selectedIds.indexOf(image.media_id)
          const selected = order !== -1

          return (
            <button
              key={image.media_id}
              type='button'
              aria-pressed={selected}
              aria-label={`${selected ? 'Remove' : 'Assign'} image ${imageIndex + 1} for variant ${index + 1}`}
              onClick={() => toggleImage(image.media_id)}
              className={`relative size-12 overflow-hidden rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                selected ? 'border-primary ring-2 ring-primary' : 'border-border hover:border-gray-400'
              }`}
            >
              <Image
                src={image.url}
                alt={image.alt || `Gallery image ${imageIndex + 1}`}
                width={48}
                height={48}
                className='size-full object-cover'
              />
              {selected && (
                <span className='absolute bottom-0 right-0 flex size-5 items-center justify-center bg-primary text-xs font-medium text-primary-foreground'>
                  {order + 1}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <FieldError>{errors.variants?.[index]?.image_ids?.message}</FieldError>
    </div>
  )
}
