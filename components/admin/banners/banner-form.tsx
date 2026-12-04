'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FormProvider, useForm, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { bannerFormSchema, bannerFormValues, bannerPayload, type BannerFormValues } from '@/lib/validations/admin-banner'
import { useToast } from '@/stores/hooks/use-toast'
import type { CatalogBanner } from '@/types/catalog'
import type { components } from '@/types/api-schema'
import { BannerDetailsFields, BannerPreview, BannerSettingsFields } from './banner-fields'
import { BannerImage } from './banner-image'

export function BannerForm({ banner }: { banner?: CatalogBanner }) {
  const router = useRouter()
  const { cache, mutate } = useSWRConfig()
  const { toast } = useToast()
  const [uploading, setUploading] = useState(false)
  const { execute, loading } = useApiRequest<CatalogBanner, components['schemas']['BannerBody']>()
  const form = useForm<BannerFormValues>({ resolver: zodResolver(bannerFormSchema), defaultValues: bannerFormValues(banner) })
  const busy = uploading || loading || form.formState.isSubmitting

  const handleSaveBanner = form.handleSubmit(async (values) => {
    if (uploading) return
    try {
      const payload = bannerPayload(values)
      const response = banner
        ? await execute('put', `/admin/banners/${encodeURIComponent(banner.id)}`, payload)
        : await execute('post', '/admin/banners', payload)
      if (!response.data?.id) throw new Error('The saved banner was not returned.')
      form.reset(bannerFormValues(response.data))
      toast(response.message || 'Banner saved successfully.', 'success')
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors) {
        let focus = true
        for (const [name, messages] of Object.entries(failure.fieldErrors)) {
          if (!(name.split('.')[0] in values)) continue
          form.setError(name as FieldPath<BannerFormValues>, { message: messages.join(' ') }, { shouldFocus: focus })
          if (focus && name === 'images') document.getElementById('banner-image-button')?.focus()
          focus = false
        }
      }
      toast(failure instanceof Error ? failure.message : 'Unable to save the banner.', 'failure')
      return
    }
    // A successful save remains successful even when a later GET fails.
    try {
      await mutate((key) => affectedCatalogKey(key, 'banners'))
      if ([...cache.keys()].some((key) => affectedCatalogKey(key, 'banners') && cache.get(key)?.error)) throw new Error('Refresh failed')
    } catch {
      toast('Banner saved, but refreshing failed. Refresh the list.', 'warning')
    }
    router.push('/admin/hero-banners')
    router.refresh()
  }, (errors) => {
    if (Object.keys(errors)[0] === 'images') document.getElementById('banner-image-button')?.focus()
  })

  return (
    <section className='flex min-w-0 flex-col gap-6'>
      <FormProvider {...form}>
        <form onSubmit={handleSaveBanner} noValidate className='flex min-w-0 flex-col gap-6'>
          <div className='flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6'>
            <AdminPageHeader title={banner ? 'Edit banner' : 'Add banner'} description='Create a clear message and a destination for your homepage.' />
            <div className='flex items-center gap-3'>
              <Button type='button' variant='outline' disabled={busy} onClick={() => router.push('/admin/hero-banners')} className='h-11 rounded-md'>Cancel</Button>
              <Button type='submit' disabled={busy} aria-busy={busy} className='h-11 rounded-md'>
                {uploading ? 'Validating image…' : busy ? 'Saving…' : 'Save banner'}
              </Button>
            </div>
          </div>
          <fieldset disabled={busy} className='grid min-w-0 items-start gap-6 lg:grid-cols-3'>
            <legend className='sr-only'>Banner content and visibility</legend>
            <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
              <BannerDetailsFields />
              <BannerImage onBusy={setUploading} disabled={busy} />
            </div>
            <div className='flex min-w-0 flex-col gap-6'>
              <BannerPreview />
              <BannerSettingsFields />
            </div>
          </fieldset>
          {uploading && <p role='status' className='text-sm'>Uploading and validating your image. Your existing image is unchanged until this finishes.</p>}
        </form>
      </FormProvider>
    </section>
  )
}
