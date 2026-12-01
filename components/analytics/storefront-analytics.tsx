'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect } from 'react'

import { analyticsMeasurementId, analyticsPage } from '@/lib/analytics/config'
import { readAnalyticsConsent } from '@/lib/analytics/consent'
import { resetAnalyticsViews, trackPageView } from '@/lib/analytics/events'
import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'

import { AnalyticsConsentBanner } from './consent-banner'

export function StorefrontAnalytics() {
  const pathname = usePathname()
  const measurementId = analyticsMeasurementId()
  const { choice, hydrated, ready, preferencesOpen, restore, setReady } = useStoreAnalytics()
  const permittedPage = analyticsPage(pathname)

  useLayoutEffect(() => {
    if (measurementId) {
      Object.assign(window, {
        [`ga-disable-${measurementId}`]: choice !== 'accepted' || !analyticsPage(pathname),
      })
    }

    if (!analyticsPage(pathname)) {
      resetAnalyticsViews()
    }
  }, [measurementId, choice, pathname])

  useEffect(() => {
    try {
      restore(readAnalyticsConsent(window.localStorage))
    } catch {
      restore(null)
    }
  }, [restore])

  useEffect(() => {
    if (ready && permittedPage) {
      trackPageView()
    }
  }, [pathname, ready, permittedPage])

  function handleAnalyticsReady() {
    if (!measurementId || ready || choice !== 'accepted' || !analyticsPage(window.location.pathname)) {
      return
    }

    window.dataLayer = window.dataLayer || []
    window.gtag = function () {
      // Google tag commands use its documented Arguments-based queue format.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    window.gtag('consent', 'update', { analytics_storage: 'granted' })
    window.gtag('js', new Date())
    window.gtag('config', measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: `${window.location.origin}${analyticsPage(window.location.pathname)!.path}`,
      page_referrer: '',
    })
    setReady(true)
  }

  if (!measurementId || !hydrated) {
    return null
  }

  return (
    <>
      {permittedPage && choice === 'accepted' && (
        <Script
          id='storefront-ga4'
          src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
          strategy='afterInteractive'
          onReady={handleAnalyticsReady}
        />
      )}
      {(permittedPage || preferencesOpen) && <AnalyticsConsentBanner />}
    </>
  )
}
