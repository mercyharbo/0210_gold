import type { Metadata } from 'next'

import { NotFoundContent } from '@/components/storefront/not-found-content'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Page not found',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default function StorefrontNotFound() {
  return <NotFoundContent />
}
