'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { ImageIcon, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { useStoreAdminBanners } from '@/stores/hooks/use-admin-banners'
import type { CatalogBanner } from '@/types/catalog'

export function BannerCard({ banner, disabled }: { banner: CatalogBanner; disabled: boolean }) {
  const { setDeletingId } = useStoreAdminBanners()
  const image = banner.images[0]
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <article className='flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-background'>
      <div className='relative flex aspect-video items-center justify-center bg-gray-100'>
        {image && image.url !== failedUrl ? (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes='(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw'
            className='object-cover'
            onError={() => setFailedUrl(image.url)}
          />
        ) : <ImageIcon aria-label='Image unavailable' className='size-8 text-gray-500' />}
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-4 p-5'>
        <div className='flex items-start justify-between gap-3'>
          <h2 className='min-w-0 text-base font-semibold wrap-anywhere'>{banner.title}</h2>
          <StatusBadge status={banner.is_active ? 'active' : 'inactive'} tone={banner.is_active ? 'success' : 'neutral'} />
        </div>
        <p className='line-clamp-2 text-sm leading-6 wrap-anywhere'>{banner.description}</p>
        <dl className='flex flex-col gap-2 text-xs'>
          <div className='flex min-w-0 gap-2'>
            <dt className='shrink-0 font-medium'>Destination</dt>
            <dd className='min-w-0 wrap-anywhere'>{banner.route}</dd>
          </div>
          <div className='flex gap-2'><dt className='font-medium'>Display order</dt><dd>{banner.sort_order}</dd></div>
        </dl>
        <div className='flex gap-3 border-t border-border pt-4'>
          <Button asChild variant='outline' className='h-10 flex-1 rounded-md'>
            <Link href={`/admin/hero-banners/${banner.id}`}><Pencil className='size-4' />Edit</Link>
          </Button>
          <Button
            type='button'
            variant='ghost'
            disabled={disabled}
            aria-label={`Delete ${banner.title}`}
            className='h-10 rounded-md text-destructive hover:text-destructive'
            onClick={() => setDeletingId(banner.id)}
          >
            <Trash2 className='size-4' />Delete
          </Button>
        </div>
      </div>
    </article>
  )
}
