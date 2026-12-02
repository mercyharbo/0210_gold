import type { Metadata } from 'next'

import { getCanonicalSiteUrl, isSiteIndexable } from './site-url'

export const privateRobots = {
  index: false,
  follow: false,
  googleBot: { index: false, follow: false },
}

export const privatePagePaths = [
  '/auth', '/admin', '/api', '/profile', '/cart', '/checkout', '/order-success',
  '/track-order', '/payment-status', '/login', '/signup', '/register', '/verify-email',
  '/forgot-password', '/change-password',
]

export function publicMetadata(
  title: string,
  description: string,
  pathname: string,
  filtered = false,
): Metadata {
  // A launch flag also confirms intent: an old SITE_URL alone must not publish canonicals.
  const siteUrl = isSiteIndexable() ? getCanonicalSiteUrl() : undefined
  const index = isSiteIndexable() && !filtered

  return {
    title,
    description,
    alternates: { canonical: siteUrl ? `${siteUrl}${pathname}` : null },
    robots: { index, follow: true, googleBot: { index, follow: true } },
    openGraph: {
      title,
      description,
      url: siteUrl ? `${siteUrl}${pathname}` : undefined,
      siteName: '0210 Gold',
      type: 'website',
      images: [{ url: '/og-image.png', alt: '0210 Gold jewellery' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
  }
}
