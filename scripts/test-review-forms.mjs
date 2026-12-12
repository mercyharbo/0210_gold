import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { PRODUCT_ID, accountReview, find, findAll, reviewHarness } from './helpers/review-harness.mjs'

const values = { rating: 5, comment: 'The piece matches the description.' }

const props = { productId: PRODUCT_ID, accountId: 'account' }

function openForm(h) {
  const view = h.productForm(props)
  assert.equal(find(view, 'form'), undefined)
  find(view, 'Button').props.onClick()
  return h.productForm(props)
}

test('guests and unavailable accounts get public reviews without a prompt or private form', () => {
  const h = reviewHarness()
  for (const account of [{ isLoading: true }, {}, ...[401, 403, 503].map((status) => ({
    error: { status }, data: { data: { id: 'account' } },
  }))]) {
    h.reads.account = account
    const page = h.reviews({ productId: PRODUCT_ID, productSlug: 'ring' })
    assert.ok(find(page, 'ReviewList'))
    assert.equal(find(page, 'ReviewForm'), undefined)
    assert.doesNotMatch(JSON.stringify(page), /Sign in|Write a review|Only signed-in/)
  }
})

test('eligibility must be confirmed for this account and product before showing any controls', () => {
  const h = reviewHarness()
  const eligible = h.reads.eligibility
  for (const read of [{}, { ...eligible, isLoading: true }, { ...eligible, isValidating: true },
    { ...eligible, error: { status: 503 } }, { data: { data: { ...eligible.data.data, eligible: false } } }]) {
    h.reads.eligibility = read
    assert.equal(h.productForm(props), null)
  }
  h.reads.eligibility = eligible
  assert.equal(h.productForm({ ...props, accountId: 'other' }), null)
  assert.equal(h.productForm({ ...props, productId: 'other' }), null)
  assert.equal(find(h.productForm(props), 'Button').props.children, 'Write a review')
  assert.ok(find(openForm(h), 'form'))
})

test('editing prefills only the signed-in customer rating and comment', async () => {
  for (const status of ['pending', 'approved', 'rejected']) {
    const h = reviewHarness()
    h.reads.eligibility.data.data.review = { ...accountReview, status }
    assert.equal(find(h.productForm(props), 'Button').props.children, 'Edit your review')
    const editor = openForm(h)
    assert.deepEqual(h.resets, [{ rating: accountReview.rating, comment: accountReview.comment }])
    await find(editor, 'form').props.onSubmit(values)
    assert.deepEqual(h.calls, [['put', `/account/reviews/${PRODUCT_ID}`, values]])
    assert.equal(find(h.productForm(props), 'form'), undefined)
    assert.ok(h.refreshes[0](`/api/account/reviews/${PRODUCT_ID}/eligibility`))
  }
})

test('product form PUTs only rating and comment, reports moderation status and refreshes reads', async () => {
  const h = reviewHarness()
  const submit = find(openForm(h), 'form').props.onSubmit
  await submit(values)
  assert.deepEqual(h.calls, [['put', `/account/reviews/${PRODUCT_ID}`, values]])
  assert.match(h.toasts[0][0], /^Your review has been saved\. It will appear on the product page after approval\.$/)
  assert.deepEqual(h.resets, [{ rating: 0, comment: '' }])
  assert.equal(h.refreshes.length, 1)

  const approved = reviewHarness()
  approved.request.execute = async () => ({ message: 'Your review has been saved.', data: { ...accountReview, status: 'approved' } })
  await find(openForm(approved), 'form').props.onSubmit(values)
  assert.match(approved.toasts[0][0], /published/)
})

test('purchase, permission and field failures keep the draft and never claim success', async () => {
  const h = reviewHarness()
  h.request.execute = async () => { throw new h.ApiError({ status: 403, code: 'PURCHASE_REQUIRED', message: 'Buy this product before reviewing it.' }) }
  await find(openForm(h), 'form').props.onSubmit(values)
  assert.deepEqual(h.toasts, [['Buy this product before reviewing it.', 'failure']])
  assert.equal(h.resets.length + h.refreshes.length, 0)

  const invalid = reviewHarness()
  invalid.request.execute = async () => { throw new invalid.ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Check the review.',
    fieldErrors: { rating: ['Choose a rating.'], comment: ['Write your review.'] } }) }
  await find(openForm(invalid), 'form').props.onSubmit(values)
  assert.deepEqual(invalid.errors, [
    ['rating', { message: 'Choose a rating.' }, { shouldFocus: true }],
    ['comment', { message: 'Write your review.' }, { shouldFocus: false }],
  ])
  assert.equal(invalid.resets.length, 0)
})

test('a failed refresh after a saved review warns without repeating the PUT', async () => {
  const h = reviewHarness()
  h.swr.mutate = async () => { throw new Error('refresh failed') }
  await find(openForm(h), 'form').props.onSubmit(values)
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
