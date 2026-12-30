export type AnalyticsConsent = 'accepted' | 'rejected'

export type AnalyticsItem = {
  item_id: string
  item_name: string
  item_brand: '0210 Gold'
  item_category?: string
  price?: number
  quantity: number
  item_variant?: string
}

export type AnalyticsList = 'home_arrivals' | 'home_necklaces' | 'home_featured' | 'shop' | 'new_arrivals' | 'collection' | 'recommendations'

export type EcommerceEvent =
  | 'view_item_list'
  | 'select_item'
  | 'view_item'
  | 'view_cart'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'begin_checkout'
  | 'add_shipping_info'
  | 'add_payment_info'
  | 'purchase'

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}
