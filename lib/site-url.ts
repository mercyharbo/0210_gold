export function getCanonicalSiteUrl() {
  try {
    const url = new URL(process.env.SITE_URL || '')

    if (url.protocol !== 'https:' || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash ||
      url.port || !url.hostname.includes('.') ||
      /(?:^|\.)(?:localhost|local|internal)\.?$/.test(url.hostname) ||
      /^\d+(?:\.\d+){3}$/.test(url.hostname)) {
      return undefined
    }

    return url.origin
  } catch {
    return undefined
  }
}

export function getSiteUrl() {
  const deploymentHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL

  return getCanonicalSiteUrl() ||
    (deploymentHost ? `https://${deploymentHost}` : 'http://localhost:4000')
}

export function isSiteIndexable() {
  return process.env.SITE_INDEXABLE === 'true' &&
    process.env.NODE_ENV === 'production' &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
    Boolean(getCanonicalSiteUrl())
}
