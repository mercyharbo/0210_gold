'use client'

import { BrandLogo } from '@/components/brand-logo'
import Link from 'next/link'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { generalSans } from '@/lib/fonts/storefront'

export default function ErrorPage({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <main className={`${generalSans.className} mx-auto flex min-h-96 max-w-xl flex-col items-start justify-center gap-5 px-6 py-12`}>
      <Link href='/' aria-label='0210 Gold home'>
        <BrandLogo alt='' className='h-auto w-24' />
      </Link>
      <h1 className='text-xl font-medium [font-family:inherit]'>We couldn’t load this page</h1>
      <ApiFeedback
        error
        message='Something went wrong while loading the page. Please try again.'
        onRetry={unstable_retry}
      />
    </main>
  )
}
