import assert from 'node:assert/strict'
import test from 'node:test'
import { accountReview, PRODUCT_ID, reviewHarness, find } from './helpers/review-harness.mjs'

test('review read schemas reject malformed records and invalid rating summaries', () => {
  const { accountReviewPageSchema, publicProductReviewsSchema } = reviewHarness().load('lib/validations/review-read.ts')
  const page = { items: [accountReview], page: 1, page_size: 24, total: 1 }
  assert.equal(accountReviewPageSchema.safeParse(page).success, true)
  for (const change of [{ rating: 9 }, { comment: null }, { status: 'paid' }, { verified_purchase: false }]) {
    assert.equal(accountReviewPageSchema.safeParse({ ...page, items: [{ ...accountReview, ...change }] }).success, false)
  }
  const publicPage = { items: [{ ...accountReview, author_name: 'Ada' }], page: 1, page_size: 24,
    total: 1, rating_count: 1, average_rating: '4.00' }
  assert.equal(publicProductReviewsSchema.safeParse(publicPage).success, true)
  assert.equal(publicProductReviewsSchema.safeParse({ ...publicPage, average_rating: '9.00' }).success, false)
  assert.equal(publicProductReviewsSchema.safeParse({ ...publicPage, items: null }).success, false)
})

test('background refreshes leave public and private pagination usable and drafts keyed by identity', () => {
  const h = reviewHarness()
  h.reads.publicReviews.isValidating = true
  const publicView = h.reviews({ productId: PRODUCT_ID, productSlug: 'ring' })
  assert.equal(find(publicView, 'ReviewList').props.isLoading, false)
  assert.equal(find(publicView, 'ReviewList').props.isRetrying, true)
  const first = find(publicView, 'ReviewForm').key
  h.reads.account.data.data.id = 'another-account'
  assert.notEqual(find(h.reviews({ productId: PRODUCT_ID, productSlug: 'ring' }), 'ReviewForm').key, first)
  assert.notEqual(find(h.reviews({ productId: 'another-product', productSlug: 'chain' }), 'ReviewForm').key, first)

  h.reads.accountReviews = { data: { data: { items: [accountReview], page: 1, page_size: 24, total: 1 } }, isValidating: true }
  assert.equal(find(h.tab(), 'Pagination').props.disabled, undefined)
})

test('private authorization errors suppress stale review records and editing controls', () => {
  for (const status of [401, 403]) {
    const h = reviewHarness()
    h.reads.accountReviews = { data: { data: { items: [accountReview], page: 1, page_size: 24, total: 1 } },
      error: { status, message: 'Sign in again.' } }
    const tree = h.tab()
    assert.equal(find(tree, 'ReviewCard'), undefined)
    assert.equal(find(tree, 'ReviewDialog'), undefined)
    assert.match(JSON.stringify(tree), /Sign in again/)
  }
})

test('private read failures hide an open editor, retain the draft and never leak to another account', () => {
  const h = reviewHarness()
  const props = { productId: PRODUCT_ID, accountId: 'account' }
  find(h.productForm(props), 'Button').props.onClick()
  assert.ok(find(h.productForm(props), 'form'))
  h.reads.eligibility.error = { status: 503, message: 'Temporarily unavailable.' }
  assert.equal(h.productForm(props), null)
  delete h.reads.eligibility.error
  assert.equal(h.productForm({ ...props, accountId: 'other' }), null)
  assert.ok(find(h.productForm(props), 'form'))
  assert.equal(h.calls.length + h.resets.length, 0)
})

test('eligibility schema rejects reviews for another product or ineligible accounts', () => {
  const schema = reviewHarness().load('lib/validations/review-read.ts').reviewEligibilitySchema
  const record = { account_id: 'account', product_id: PRODUCT_ID, eligible: true, review: accountReview }
  assert.ok(schema.safeParse(record).success)
  assert.ok(schema.safeParse({ ...record, eligible: false, review: null }).success)
  assert.equal(schema.safeParse({ ...record, eligible: false }).success, false)
  assert.equal(schema.safeParse({ ...record, review: { ...accountReview, product_id: 'other' } }).success, false)
})
