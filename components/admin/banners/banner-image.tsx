'use client'

import Image from 'next/image'
import { useRef } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { ImageDropzone } from '@/components/admin/media/image-dropzone'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import type { UploadAuthorization } from '@/types/catalog'
import type { BannerFormValues } from '@/lib/validations/admin-banner'

export function BannerImage({ onBusy, disabled }: { onBusy: (busy: boolean) => void; disabled: boolean }) {
  const { control, register, setValue, formState: { errors } } = useFormContext<BannerFormValues>()
  const image = useWatch({ control, name: 'images' })[0]
  const authorize = useApiRequest<UploadAuthorization>()
  const complete = useApiRequest<{ media_id: string; url: string }>()
  const { toast } = useToast()
  const uploading = useRef(false)

  async function handleUploadBanner(file?: File) {
    if (!file || disabled || uploading.current) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
      toast('Choose one JPEG, PNG, WebP or AVIF image up to 8 MiB.', 'failure')
      return
    }
    uploading.current = true
    onBusy(true)
    try {
      const response = await authorize.execute('post', '/admin/media/uploads', {
        kind: 'banner', content_type: file.type, size: file.size,
      })
      if (!response.data) throw new Error('Upload authorization was not returned.')
      // Storage protocol exception: the authorized URL receives the raw file, not an API JSON request.
      const uploaded = await fetch(response.data.upload_url, {
        method: 'PUT', headers: response.data.headers, body: file,
      })
      if (!uploaded.ok) throw new Error('Image upload failed. Your existing image is unchanged.')
      const confirmed = await complete.execute('post', `/admin/media/${encodeURIComponent(response.data.media_id)}/complete`)
      if (!confirmed.data) throw new Error('Image validation could not be confirmed.')
      setValue('images', [{ ...confirmed.data, alt: image?.alt ?? '' }], { shouldDirty: true, shouldValidate: true })
      toast(confirmed.message || 'Image uploaded and validated.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Image upload failed. Your existing image is unchanged.', 'failure')
      // Abandoned uploads are left to safe cleanup; never delete the attached image.
    } finally {
      uploading.current = false
      onBusy(false)
    }
  }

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
        <ImageDropzone
          inputId='banner-image'
          maxSizeMiB={8}
          disabled={disabled}
          replacing={Boolean(image)}
          invalid={Boolean(errors.images)}
          onSelect={(files) => {
            if (!files?.length) return
            if (files.length !== 1) { toast('Choose one banner image at a time.', 'failure'); return }
            void handleUploadBanner(files[0])
          }}
        />
        <FieldError>{errors.images?.message || errors.images?.root?.message}</FieldError>
      </Field>
    </section>
  )
}
