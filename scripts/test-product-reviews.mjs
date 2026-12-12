import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { PRODUCT_ID, find, reviewHarness } from './helpers/review-harness.mjs'

const publicPage = (overrides = {}) => ({
  items: [], total: 0, page: 1, page_size: 24, average_rating: null, rating_count: 0, ...overrides,
})
const publicItem = {
  id: 'public-a', author_name: 'Ada', rating: 4, comment: 'Accurate description.',
  verified_purchase: true, created_at: '2026-12-03T00:00:00Z',
}

test('read keys encode slugs, paginate and match only review reads', () => {
  const reads = sourceLoader()('lib/reviews/review-reads.ts')
  assert.equal(reads.productReviewsKey('gold ring/18k', 2), '/api/catalog/products/gold%20ring%2F18k/reviews?page=2&page_size=24')
  assert.equal(reads.reviewEligibilityKey(PRODUCT_ID), `/api/account/reviews/${PRODUCT_ID}/eligibility`)
  assert.ok(reads.isReviewReadKey(reads.reviewEligibilityKey(PRODUCT_ID)))
  assert.equal(reads.isReviewReadKey('/api/account/reviews?page=1&page_size=24'), true)
  assert.equal(reads.isReviewReadKey(reads.productReviewsKey('ring', 1)), true)
  for (const key of ['/api/account/profile', '/api/catalog/products/ring', '/api/account/reviews-extra', null]) {
    assert.equal(reads.isReviewReadKey(key), false)
  }
})

test('schema trims and bounds input; field errors and status notes follow the server', () => {
  const h = reviewHarness()
  const review = h.load('lib/validations/review.ts')
  assert.deepEqual(review.reviewFormSchema.parse({ rating: 5, comment: '  Good  ' }), { rating: 5, comment: 'Good' })
  for (const value of [{ rating: 0, comment: 'Good' }, { rating: 4.5, comment: 'Good' }, { rating: 5, comment: ' ' }, { rating: 5, comment: 'x'.repeat(2001) }]) {
    assert.equal(review.reviewFormSchema.safeParse(value).success, false)
  }
  const failure = new h.ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Check the review.',
    fieldErrors: { comment: ['Too long.'], rating: ['Choose a rating.'], customer_id: ['Ignored.'] } })
  assert.deepEqual(review.reviewFieldErrors(failure), [{ name: 'rating', message: 'Choose a rating.' }, { name: 'comment', message: 'Too long.' }])
  assert.deepEqual(review.reviewFieldErrors(new Error('network')), [])
  assert.match(review.reviewStatusNote('pending'), /after approval/)
  assert.match(review.reviewStatusNote('approved'), /published/)
})

test('public list separates loading, errors, genuine empty data and server ratings', () => {
  const h = reviewHarness()
  assert.ok(find(h.list({ isLoading: true }), 'Skeleton'))
  const failed = JSON.stringify(h.list({ errorMessage: 'Reviews unavailable.' }))
  assert.match(failed, /Reviews unavailable/)
  assert.doesNotMatch(failed, /No reviews yet|out of 5 ·/)
  assert.match(JSON.stringify(h.list({ reviewResults: publicPage() })), /No reviews yet/)

  const results = publicPage({ items: [publicItem], total: 25, rating_count: 25, average_rating: '4.20' })
  const view = h.list({ reviewResults: results, errorMessage: 'Refresh failed.', onPageChange: () => {} })
  const text = JSON.stringify(view)
  assert.match(text, /4\.20.*out of 5/)
  assert.match(text, /Accurate description|Verified purchase/)
  assert.match(text, /Refresh failed/)
  assert.doesNotMatch(text, /email|customer_id|moderation/)
  const pagination = find(view, 'Pagination')
  assert.deepEqual([pagination.props.page, pagination.props.pageSize, pagination.props.total], [1, 24, 25])
})

test('public reviews read inside the owner, retry the GET and reset paging per product', () => {
  const h = reviewHarness()
  h.reads.publicReviews.error = { message: 'Reviews unavailable.' }
  let list = find(h.reviews({ productId: PRODUCT_ID, productSlug: 'ring' }), 'ReviewList')
  assert.equal(list.props.errorMessage, 'Reviews unavailable.')
  list.props.onRetry()
  assert.deepEqual(h.calls.at(-1), ['public-retry'])
  list.props.onPageChange(3)
  h.reviews({ productId: PRODUCT_ID, productSlug: 'ring' })
  assert.deepEqual(h.keys.at(-1), ['public', 'ring', 3])
  list = find(h.reviews({ productId: PRODUCT_ID, productSlug: 'chain' }), 'ReviewList')
  assert.deepEqual(h.keys.at(-1), ['public', 'chain', 1])
})
