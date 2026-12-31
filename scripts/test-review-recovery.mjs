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
  for (const status of [401, 403, 409]) {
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

test('owned reviews use current product links, explain moderation and keep unlisted pieces manageable', () => {
  const h = reviewHarness()
  const { ProfileReviewCard } = h.load('components/profile/profile-review-card.tsx')
  const schema = h.load('lib/validations/review-read.ts').accountReviewPageSchema
  const page = { page: 1, page_size: 24, total: 1 }
  const parse = (product) => schema.safeParse({ ...page, items: [{ ...accountReview, product }] })
  assert.ok(parse(null).success)
  assert.equal(parse({ name: 'Chain', slug: '../account' }).success, false)

  for (const [status, note] of [['pending', /waiting for approval/], ['approved', /visible on the product page/],
    ['rejected', /submit it again/]]) {
    const tree = ProfileReviewCard({ review: { ...accountReview, status } })
    assert.equal(find(tree, 'Link').props.href, '/products/gold-chain')
    assert.equal(find(tree, 'StatusBadge').props.status, status)
    assert.match(JSON.stringify(tree), note)
  }

  const hidden = ProfileReviewCard({ review: { ...accountReview, product: null } })
  assert.equal(find(hidden, 'Link'), undefined)
  assert.match(JSON.stringify(hidden), /product page is unavailable/)
  assert.ok(find(hidden, 'ReviewDelete'))
  assert.ok(find(hidden, 'Button'))
})

test('customers can refresh moderation, see stale data warnings and recover an empty last page', async () => {
  const h = reviewHarness()
  const read = h.reads.accountReviews
  read.data = { data: { items: [accountReview], page: 1, page_size: 24, total: 25 } }
  await find(h.tab(), 'Button').props.onClick()
  assert.deepEqual(h.calls, [['account-retry']])
  read.error = { status: 503, message: 'Please retry.' }
  assert.match(JSON.stringify(h.tab()), /out of date/)
  delete read.error
  find(h.tab(), 'Pagination').props.onPageChange(2)
  read.data.data = { items: [], total: 24, page: 2, page_size: 24 }
  const empty = h.tab()
  assert.equal(find(empty, 'Pagination'), undefined)
  findAll(empty, (node) => node.props?.children === 'Back to the first page')[0].props.onClick()
  h.tab()
  assert.deepEqual(h.keys.at(-1), ['account', 1])
})

test('unchanged edits skip writes and unconfirmed changes keep dialogs open', async () => {
  const h = reviewHarness()
  const props = { review: accountReview, onClose: () => assert.fail('closed without confirmation') }
  const submit = find(h.dialog(props), 'form').props.onSubmit
  await submit(accountReview)
  assert.equal(h.calls.length, 0)
  for (const data of [null, { ...accountReview, rating: 3, product_id: PRODUCT_ID.replace(/1$/, '2') }]) {
    h.request.execute = async () => ({ data })
    await find(h.dialog(props), 'form').props.onSubmit({ rating: 3, comment: accountReview.comment })
    assert.equal(h.toasts.at(-1)[1], 'warning')
  }
  h.request.execute = async () => ({ data: { deleted: false } })
  find(h.remove({ productId: PRODUCT_ID }), 'Button').props.onClick()
  find(h.remove({ productId: PRODUCT_ID }), 'ConfirmDialog').props.onConfirm()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(h.state[0], true)
  assert.equal(h.refreshes.length, 0)
  assert.equal(h.toasts.at(-1)[1], 'warning')
})
