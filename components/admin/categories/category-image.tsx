'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { Trash2 } from 'lucide-react'
import { useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { CategoryFormValues } from '@/lib/validations/admin-category'
import { CatalogImageUpload, type UploadControls } from '@/components/admin/media/catalog-image-upload'

export function CategoryImage({ onBusy, disabled }: { onBusy: (busy: boolean) => void; disabled: boolean }) {
  const { control, register, getValues, setValue, formState: { errors } } = useFormContext<CategoryFormValues>()
  const image = useWatch({ control, name: 'images' })[0]
  const upload = useRef<UploadControls>(null)

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Category image</h2></CardTitle>
        <CardDescription>Optional single image. Image changes take effect when you save.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-4'>
          {image && (
            <div className='flex items-start gap-3 rounded-md border border-border bg-gray-50 p-3'>
              <Image src={image.url} alt={image.alt || 'Category image preview'} width={80} height={80} className='size-16 shrink-0 rounded-md object-cover sm:size-20' />
              <Field className='min-w-0 flex-1' data-invalid={!!errors.images?.[0]?.alt}>
                <FieldLabel htmlFor='image-alt'>Image description</FieldLabel>
                <Input id='image-alt' className='h-10 rounded-md bg-background' {...register('images.0.alt')} aria-invalid={!!errors.images?.[0]?.alt} />
                <FieldError>{errors.images?.[0]?.alt?.message}</FieldError>
              </Field>
              <Button type='button' variant='ghost' size='icon-sm' aria-label='Remove image' onClick={() => {
                upload.current?.cancel()
                setValue('images', [], { shouldDirty: true })
              }}><Trash2 className='size-4' /></Button>
            </div>
          )}
          <Field data-invalid={!!errors.images}>
            <FieldLabel htmlFor='category-image' className='sr-only'>{image ? 'Replace image' : 'Upload image'}</FieldLabel>
            <CatalogImageUpload
            ref={upload}
            kind='category'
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
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
