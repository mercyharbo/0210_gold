'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { ArrowDown, ArrowUp, RefreshCw, Trash2 } from 'lucide-react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { CatalogImageUpload, type UploadControls } from '@/components/admin/media/catalog-image-upload'
import { productImageAccept } from '@/lib/products/media'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductImages({ disabled, onBusy }: { disabled: boolean; onBusy: (busy: boolean) => void }) {
  const form = useFormContext<ProductFormValues>()
  const images = useWatch({ control: form.control, name: 'images' })
  const { fields, append, update, remove, move } = useFieldArray({ control: form.control, name: 'images' })
  const upload = useRef<UploadControls>(null)
  const replacementInput = useRef<HTMLInputElement>(null)
  const replacementId = useRef<string | null>(null)

  function updateReferences(previousId: string, replacementId?: string) {
    form.getValues('variants').forEach((variant, index) => {
      if (!variant.image_ids.includes(previousId)) return

      const ids = replacementId
        ? variant.image_ids.map((id) => id === previousId ? replacementId : id)
        : variant.image_ids.filter((id) => id !== previousId)

      form.setValue(`variants.${index}.image_ids`, ids, { shouldDirty: true, shouldValidate: true })
    })
  }

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Product images</h2></CardTitle>
        <CardDescription>The first image is primary. Changes apply only when you save.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-4'>
          {fields.map((field, index) => (
            <div key={field.id} className='flex flex-col gap-3 rounded-md border border-border bg-gray-50 p-3'>
              <div className='flex items-start gap-3'>
                <Image src={field.url} alt={images[index]?.alt || `Product image ${index + 1} preview`} width={80} height={80} className='size-16 shrink-0 rounded-md object-cover sm:size-20' />
                <Field className='min-w-0 flex-1' data-invalid={!!form.formState.errors.images?.[index]?.alt}>
                  <FieldLabel htmlFor={`product-image-alt-${index}`}>{index === 0 ? 'Primary image description' : `Image ${index + 1} description`}</FieldLabel>
                  <Input id={`product-image-alt-${index}`} className='h-10 rounded-md bg-background' {...form.register(`images.${index}.alt`)} aria-invalid={!!form.formState.errors.images?.[index]?.alt} />
                  <FieldError>{form.formState.errors.images?.[index]?.alt?.message}</FieldError>
                </Field>
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button type='button' size='sm' variant='outline' disabled={disabled} onClick={() => { replacementId.current = field.media_id; replacementInput.current?.click() }}><RefreshCw className='size-4' />Replace<span className='sr-only'> image {index + 1}</span></Button>
                <Button type='button' size='icon-sm' variant='ghost' disabled={disabled || index === 0} aria-label={`Move image ${index + 1} earlier`} onClick={() => move(index, index - 1)}><ArrowUp className='size-4' /></Button>
                <Button type='button' size='icon-sm' variant='ghost' disabled={disabled || index === fields.length - 1} aria-label={`Move image ${index + 1} later`} onClick={() => move(index, index + 1)}><ArrowDown className='size-4' /></Button>
                <Button type='button' size='icon-sm' variant='ghost' disabled={disabled} aria-label={`Remove image ${index + 1}`} onClick={() => {
                  const removedId = images[index]?.media_id
                  remove(index)
                  if (removedId) {
                    upload.current?.cancel(removedId)
                    updateReferences(removedId)
                  }
                }}><Trash2 className='size-4' /></Button>
              </div>
            </div>
          ))}
          <CatalogImageUpload
            ref={upload}
            kind='product'
            count={fields.length}
            disabled={disabled}
            invalid={!!form.formState.errors.images}
            onBusy={onBusy}
            onUploaded={(image, target) => {
              if (!target) {
                append({ ...image, alt: '' }, { shouldFocus: false })
                return
              }
              const current = form.getValues('images')
              const index = current.findIndex(item => item.media_id === target)
              if (index < 0) return
              update(index, { ...image, alt: current[index].alt })
              updateReferences(target, image.media_id)
            }}
          />
          <FieldError>{form.formState.errors.images?.message || form.formState.errors.images?.root?.message}</FieldError>
          <Input ref={replacementInput} type='file' className='hidden' accept={productImageAccept} disabled={disabled} aria-label='Choose replacement product image' onChange={(event) => {
            const target = replacementId.current
            if (target) upload.current?.replace(event.target.files, target)
            replacementId.current = null
            event.target.value = ''
          }} />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
