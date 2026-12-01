import type { AnalyticsConsent } from '@/types/analytics'

export const consentStorageKey = 'fm-luxe-analytics-consent'
const consentVersion = 1
const consentLifetime = 180 * 24 * 60 * 60 * 1000

export function readAnalyticsConsent(storage: Pick<Storage, 'getItem'>, now = Date.now()) {
  try {
    const saved: unknown = JSON.parse(storage.getItem(consentStorageKey) || 'null')

    if (typeof saved === 'object' && saved !== null &&
      'version' in saved && saved.version === consentVersion &&
      'expiresAt' in saved && typeof saved.expiresAt === 'number' && Number.isFinite(saved.expiresAt) &&
      'choice' in saved &&
      saved.expiresAt > now && saved.expiresAt <= now + consentLifetime &&
      (saved.choice === 'accepted' || saved.choice === 'rejected')) {
      return saved.choice as AnalyticsConsent
    }
  } catch {
    // Blocked storage or invalid data means analytics stays unapproved.
  }

  return null
}

export function saveAnalyticsConsent(storage: Pick<Storage, 'setItem'>, choice: AnalyticsConsent) {
  try {
    storage.setItem(consentStorageKey, JSON.stringify({
      choice,
      version: consentVersion,
      expiresAt: Date.now() + consentLifetime,
    }))
  } catch {
    // The choice still applies in memory for this page session.
  }
}

export function clearAnalyticsCookies() {
  const names = document.cookie.split(';').map((cookie) => cookie.trim().split('=')[0])
  const hostname = window.location.hostname
  const domains = hostname.split('.').map((_, index, parts) => parts.slice(index).join('.'))

  names.filter((name) => /^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(name)).forEach((name) => {
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`

    domains.forEach((domain) => {
      document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${domain}; SameSite=Lax`
    })
  })
}
