import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { PRODUCT_ID, accountReview, find, findAll, reviewHarness } from './helpers/review-harness.mjs'

const publicPage = (overrides = {}) => ({
  items: [], total: 0, page: 1, page_size: 24, average_rating: null, rating_count: 0, ...overrides,
})
const publicItem = {
  id: 'public-a', author_name: 'Ada', rating: 4, comment: 'Accurate description.',
  verified_purchase: true, created_at: '2026-12-03T00:00:00Z',
}
const values = { rating: 5, comment: 'The piece matches the description.' }

test('read keys encode slugs, paginate and match only review reads', () => {
  const reads = sourceLoader()('lib/reviews/review-reads.ts')
  assert.equal(reads.productReviewsKey('gold ring/18k', 2), '/api/catalog/products/gold%20ring%2F18k/reviews?page=2&page_size=24')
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

test('product form shows account states and only renders the form for a signed-in account', () => {
  const h = reviewHarness()
  h.reads.account = { error: { status: 401, message: 'Sign in.' }, isLoading: false, mutate: async () => {} }
  let view = h.productForm({ productId: PRODUCT_ID })
  assert.ok(findAll(view, (node) => node.type === 'Link' && node.props.href === '/login').length)
  assert.equal(find(view, 'form'), undefined)

  h.reads.account = { error: { status: 403, message: 'Verify your email first.' }, isLoading: false, mutate: async () => {} }
  view = h.productForm({ productId: PRODUCT_ID })
  assert.match(JSON.stringify(view), /Verify your email first/)
  assert.equal(find(view, 'form'), undefined)

  h.reads.account = { isLoading: true, mutate: async () => {} }
  assert.match(JSON.stringify(h.productForm({ productId: PRODUCT_ID })), /Checking your account/)

  h.reads.account = { error: { status: 503, message: 'Service unavailable.' }, isLoading: false, mutate: async () => {} }
  assert.equal(find(h.productForm({ productId: PRODUCT_ID }), 'ApiFeedback').props.message, 'Service unavailable.')
})

test('product form PUTs only rating and comment, reports moderation status and refreshes reads', async () => {
  const h = reviewHarness()
  const submit = find(h.productForm({ productId: PRODUCT_ID }), 'form').props.onSubmit
  await submit(values)
  assert.deepEqual(h.calls, [['put', `/account/reviews/${PRODUCT_ID}`, values]])
  assert.match(h.toasts[0][0], /^Your review has been saved\. It will appear on the product page after approval\.$/)
  assert.deepEqual(h.resets, [{ rating: 0, comment: '' }])
  assert.equal(h.refreshes.length, 1)

  const approved = reviewHarness()
  approved.request.execute = async () => ({ message: 'Your review has been saved.', data: { ...accountReview, status: 'approved' } })
  await find(approved.productForm({ productId: PRODUCT_ID }), 'form').props.onSubmit(values)
  assert.match(approved.toasts[0][0], /published/)
})

test('purchase, permission and field failures keep the draft and never claim success', async () => {
  const h = reviewHarness()
  h.request.execute = async () => { throw new h.ApiError({ status: 403, code: 'PURCHASE_REQUIRED', message: 'Buy this product before reviewing it.' }) }
  await find(h.productForm({ productId: PRODUCT_ID }), 'form').props.onSubmit(values)
  assert.deepEqual(h.toasts, [['Buy this product before reviewing it.', 'failure']])
  assert.equal(h.resets.length + h.refreshes.length, 0)

  const invalid = reviewHarness()
  invalid.request.execute = async () => { throw new invalid.ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Check the review.',
    fieldErrors: { rating: ['Choose a rating.'], comment: ['Write your review.'] } }) }
  await find(invalid.productForm({ productId: PRODUCT_ID }), 'form').props.onSubmit(values)
  assert.deepEqual(invalid.errors, [
    ['rating', { message: 'Choose a rating.' }, { shouldFocus: true }],
    ['comment', { message: 'Write your review.' }, { shouldFocus: false }],
  ])
  assert.equal(invalid.resets.length, 0)
})

test('a failed refresh after a saved review warns without repeating the PUT', async () => {
  const h = reviewHarness()
  h.swr.mutate = async () => { throw new Error('refresh failed') }
  await find(h.productForm({ productId: PRODUCT_ID }), 'form').props.onSubmit(values)
  assert.equal(h.calls.filter(([method]) => method === 'put').length, 1)
  assert.equal(h.toasts[0][1], 'success')
  assert.deepEqual(h.toasts.at(-1), ['Your review was saved, but refreshing reviews failed. Please refresh the page.', 'warning'])
})

test('edit dialog saves by product ID, closes only after success and blocks closing while saving', async () => {
  const h = reviewHarness()
  const closed = []
  let view = h.dialog({ review: accountReview, onClose: () => closed.push(true) })
  await find(view, 'form').props.onSubmit({ rating: 3, comment: 'Updated.' })
  assert.deepEqual(h.calls[0], ['put', `/account/reviews/${PRODUCT_ID}`, { rating: 3, comment: 'Updated.' }])
  assert.equal(closed.length, 1)
  assert.equal(h.refreshes.length, 1)

  const failing = reviewHarness()
  failing.request.execute = async () => { throw new failing.ApiError({ status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Try again soon.' }) }
  const kept = []
  await find(failing.dialog({ review: accountReview, onClose: () => kept.push(true) }), 'form').props.onSubmit(values)
  assert.equal(kept.length, 0)

  failing.request.loading = true
  view = failing.dialog({ review: accountReview, onClose: () => kept.push(true) })
  find(view, 'Dialog').props.onOpenChange(false)
  assert.equal(kept.length, 0)
})

test('delete sends no body, keeps the dialog on failure and closes after success', async () => {
  const h = reviewHarness()
  h.request.execute = async () => { throw new h.ApiError({ status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Try again soon.' }) }
  find(h.remove({ productId: PRODUCT_ID }), 'Button').props.onClick()
  await find(h.remove({ productId: PRODUCT_ID }), 'ConfirmDialog').props.onConfirm()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(h.state[0], true)
  assert.deepEqual(h.toasts.at(-1), ['Try again soon.', 'failure'])

  const ok = reviewHarness()
  find(ok.remove({ productId: PRODUCT_ID }), 'Button').props.onClick()
  find(ok.remove({ productId: PRODUCT_ID }), 'ConfirmDialog').props.onConfirm()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(ok.calls[0], ['delete', `/account/reviews/${PRODUCT_ID}`])
  assert.equal(ok.state[0], false)
  assert.equal(ok.refreshes.length, 1)
  assert.equal(find(ok.remove({ productId: PRODUCT_ID }), 'ConfirmDialog').props.isPending, false)
})

test('profile list waits for a real response, preserves server order and paginates', () => {
  const h = reviewHarness()
  h.reads.accountReviews.isLoading = true
  let tree = h.tab()
  assert.ok(find(tree, 'Skeleton'))
  assert.doesNotMatch(JSON.stringify(tree), /haven’t reviewed/)

  h.reads.accountReviews = { error: { message: 'Reviews unavailable.' }, isLoading: false, mutate: async () => {} }
  tree = h.tab()
  assert.equal(find(tree, 'ApiFeedback').props.message, 'Reviews unavailable.')
  assert.doesNotMatch(JSON.stringify(tree), /haven’t reviewed/)

  h.reads.accountReviews = { data: { data: { items: [], total: 0, page: 1, page_size: 24 } }, isLoading: false, mutate: async () => {} }
  assert.match(JSON.stringify(h.tab()), /haven’t reviewed/)

  const second = { ...accountReview, id: 'review-b', status: 'pending' }
  h.reads.accountReviews = { data: { data: { items: [second, accountReview], total: 30, page: 1, page_size: 24 } }, isLoading: false, mutate: async () => {} }
  tree = h.tab()
  assert.deepEqual(findAll(tree, (node) => node.type === 'ReviewCard').map((node) => node.key), ['review-b', 'review-a'])
  find(tree, 'Pagination').props.onPageChange(2)
  h.tab()
  assert.deepEqual(h.keys.at(-1), ['account', 2])
})

test('review components add no analytics and no legacy review module imports', () => {
  for (const file of ['components/catalog/product-reviews.tsx', 'components/catalog/product-review-form.tsx', 'components/profile/profile-reviews-tab.tsx', 'components/profile/profile-review-dialog.tsx', 'components/profile/profile-review-delete.tsx']) {
    const source = fs.readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /track[A-Z]\w*\(|gtag|storefront-reviews|index\/product-details/)
  }
})

test('rating radios store a number, because react-hook-form ignores valueAsNumber on radios', () => {
  const changes = []
  const field = { name: 'rating', value: 0, ref: () => {}, onBlur: () => {}, onChange: (value) => changes.push(value) }
  const load = sourceLoader({
    'react-hook-form': { useController: () => ({ field }), useWatch: () => '' },
    '@/components/ui/field': { Field: 'Field', FieldError: 'FieldError', FieldLabel: 'FieldLabel' },
    '@/components/ui/textarea': { Textarea: 'Textarea' },
  })
  const view = load('components/catalog/review-fields.tsx').ReviewFields({
    form: { control: {}, formState: { errors: {} }, register: () => ({}) }, idPrefix: 'review',
  })
  const radios = findAll(view, (node) => node.type === 'input' && node.props.type === 'radio')
  assert.equal(radios.length, 5)
  radios[3].props.onChange()
  assert.deepEqual(changes, [4])
  assert.equal(typeof changes[0], 'number')
})
