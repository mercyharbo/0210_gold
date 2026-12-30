'use client'

import Image from 'next/image'
import { useFormContext, useWatch } from 'react-hook-form'
import { CatalogImageUpload } from '@/components/admin/media/catalog-image-upload'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { BannerFormValues } from '@/lib/validations/admin-banner'

export function BannerImage({ onBusy, disabled }: { onBusy: (busy: boolean) => void; disabled: boolean }) {
  const { control, register, getValues, setValue, formState: { errors } } = useFormContext<BannerFormValues>()
  const image = useWatch({ control, name: 'images' })[0]

  return (
    <section className='flex min-w-0 flex-col gap-5 rounded-lg border border-border p-5 sm:p-6'>
      <div className='flex flex-col gap-2'>
        <h2 className='text-base font-semibold'>Banner image</h2>
        <p className='text-sm'>Use one landscape image. Replacements take effect after validation and saving.</p>
      </div>
      {image && (
        <div className='flex min-w-0 flex-col gap-4 rounded-md border border-border bg-gray-50 p-4 sm:flex-row sm:items-start'>
          <Image src={image.url} alt={image.alt || 'Selected banner image'} width={128} height={80} className='h-20 w-32 shrink-0 rounded-md object-cover' />
          <Field className='min-w-0 flex-1'>
            <FieldLabel htmlFor='banner-image-alt'>Image description</FieldLabel>
            <Input id='banner-image-alt' maxLength={300} {...register('images.0.alt')} aria-invalid={Boolean(errors.images?.[0]?.alt)} className='h-10 rounded-md bg-background' />
            <FieldError>{errors.images?.[0]?.alt?.message}</FieldError>
          </Field>
        </div>
      )}
      <Field>
        <FieldLabel htmlFor='banner-image' className='sr-only'>{image ? 'Replace banner image' : 'Upload banner image'}</FieldLabel>
        <CatalogImageUpload
          kind='banner'
          count={image ? 1 : 0}
          disabled={disabled}
          invalid={!!errors.images}
          onBusy={onBusy}
          onUploaded={(data) => {
            const alt = getValues('images')[0]?.alt ?? ''
            setValue('images', [{ ...data, alt }], { shouldDirty: true, shouldValidate: true })
          }}
        />
        <FieldError>{errors.images?.message || errors.images?.root?.message}</FieldError>
      </Field>
    </section>
  )
}
