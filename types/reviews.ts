import type { components } from './api-schema'
import type { CatalogProduct } from './catalog'

export type ReviewEligibility = components['schemas']['ReviewEligibility']
export type AccountReview = components['schemas']['ReviewData']
export type ReviewFormValues = components['schemas']['ReviewBody']
export type PublicProductReviews = components['schemas']['PublicReviewPage']

// Optional display information can be supplied when product data is available.
export type ProfileReview = AccountReview & {
  product?: Pick<CatalogProduct, 'name' | 'slug'>
}
export type AccountReviewPage = components['schemas']['Page_ReviewData_']
