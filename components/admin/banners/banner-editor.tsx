'use client'

import Link from 'next/link'
import { z } from 'zod'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAdminBanner } from '@/hooks/use-admin-endpoint'
import { BannerForm } from './banner-form'
import { BannerEditorLoading } from './banners-loading'

export function BannerEditor({ id }: { id: string }) {
  const validId = z.string().uuid().safeParse(id).success
  const { data, error, isLoading, isValidating, mutate } = useAdminBanner(validId ? id : null)
  const restricted = error && [401, 403, 404].includes(error.status)

  function retry() {
    void mutate().catch(() => undefined)
  }

  if (isLoading && !data) return <BannerEditorLoading />

  return (
    <div className='flex min-w-0 flex-col gap-5'>
      {!validId && <ApiFeedback error message='This banner reference is invalid.' />}
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />}
      {validId && !data && !error && <ApiFeedback message='Banner information is unavailable.' onRetry={retry} />}
      {validId && data?.data && !restricted && <BannerForm key={id} banner={data.data} />}
      {(!validId || restricted) && <Link href='/admin/hero-banners' className='w-fit text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary'>Back to banners</Link>}
    </div>
  )
}
