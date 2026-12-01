import type { MetadataRoute } from 'next'

import { getCanonicalSiteUrl, isSiteIndexable } from '@/lib/site-url'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getCanonicalSiteUrl()

  // Public noindex pages stay crawlable so robots can read the directive.
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    ...(isSiteIndexable() && siteUrl ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
  }
}
