import { useAnalyticsConsentStore } from '@/stores/analytics-consent'
import type { AnalyticsItem, AnalyticsList, EcommerceEvent } from '@/types/analytics'

import { analyticsMeasurementId, analyticsPage } from './config'

let currentPath = ''
const sentViews = new Set<string>()

export function resetAnalyticsViews() {
  currentPath = ''
  sentViews.clear()
}

function sendAnalyticsEvent(name: string, payload: Record<string, unknown>, viewKey?: string) {
  if (typeof window === 'undefined') {
    return false
  }

  const { choice, ready } = useAnalyticsConsentStore.getState()
  const page = analyticsPage(window.location.pathname)

  if (!analyticsMeasurementId() || choice !== 'accepted' || !ready || !window.gtag || !page) {
    return false
  }

  if (currentPath !== window.location.pathname) {
    currentPath = window.location.pathname
    sentViews.clear()
  }

  if (viewKey && sentViews.has(viewKey)) {
    return false
  }

  window.gtag('event', name, {
    ...payload,
    page_location: `${window.location.origin}${page.path}`,
    page_title: page.title,
    page_referrer: '',
  })

  if (viewKey) {
    sentViews.add(viewKey)
  }

  return true
}

export function trackPageView() {
  return sendAnalyticsEvent('page_view', {}, 'page_view')
}

export function trackEcommerce(
  event: EcommerceEvent,
  items: AnalyticsItem[],
  list?: AnalyticsList,
  viewKey?: string,
  serverValue?: string | number,
  checkout?: { checkout_type: 'guest' | 'signed_in'; transaction_id?: string },
) {
  if (!items.length) {
    return false
  }

  const measuredItems = items.slice(0, 200)
  const value =
    serverValue !== undefined && Number.isFinite(Number(serverValue)) ? Number(serverValue) : undefined

  return sendAnalyticsEvent(
    event,
    {
      currency: 'NGN',
      ...checkout,
      ...(value !== undefined ? { value } : {}),
      items: measuredItems,
      ...(list ? { item_list_id: list, item_list_name: list } : {}),
    },
    viewKey,
  )
}
