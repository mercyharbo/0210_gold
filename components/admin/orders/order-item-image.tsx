'use client'

import Image from 'next/image'
import { Package } from 'lucide-react'
import { useState } from 'react'

export function OrderItemImage({ url, alt, name }: {
  url?: string | null
  alt?: string | null
  name: string
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <span className='relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 sm:size-20'>
      {url && url !== failedUrl ? (
        <Image
          src={url}
          alt={alt || name}
          fill
          sizes='(min-width: 640px) 80px, 64px'
          className='object-cover'
          onError={() => setFailedUrl(url)}
        />
      ) : <Package aria-hidden='true' className='size-6' />}
    </span>
  )
}
