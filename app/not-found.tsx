import { BrandLogo } from '@/components/brand-logo'
import type { Metadata } from 'next'
import Link from 'next/link'

import { NotFoundContent } from '@/components/storefront/not-found-content'
import { generalSans } from '@/lib/fonts/storefront'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default function NotFound() {
  return (
    <div className={`${generalSans.className} flex min-h-svh flex-col bg-background text-foreground`}>
      <header className='px-6 py-6'>
        <Link href='/' aria-label='0210 Gold home' className='inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'>
          <BrandLogo alt='' className='h-auto w-24' />
        </Link>
      </header>
      <main className='flex flex-1 items-center'>
        <NotFoundContent />
      </main>
    </div>
  )
}
