import assert from 'node:assert/strict'
import test from 'node:test'
import { accountReview, PRODUCT_ID, reviewHarness, find, findAll } from './helpers/review-harness.mjs'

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

test('account refresh failures keep the review editor visible but block another submission', async () => {
  const h = reviewHarness()
  h.reads.account.error = { status: 503, message: 'Temporarily unavailable.' }
  const tree = h.productForm({ productId: PRODUCT_ID })
  assert.ok(find(tree, 'form'))
  assert.equal(findAll(tree, (node) => node.type === 'Button' && node.props.type === 'submit')[0].props.disabled, true)
  await find(tree, 'form').props.onSubmit({ rating: 4, comment: 'Draft remains.' })
  assert.equal(h.calls.length, 0)
  assert.equal(h.resets.length, 0)
})
