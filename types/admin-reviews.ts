import type { components } from './api-schema'

export type AdminReview = components['schemas']['AdminReviewData']
export type AdminReviewPage = components['schemas']['Page_AdminReviewData_']
export type AdminModeration = components['schemas']['ModerationBody']
export type BulkModeration = components['schemas']['BulkModeration']
export type ReviewFilter = AdminReview['status'] | 'all'
