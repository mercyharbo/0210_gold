import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { review, moderationUi, readUi } from './helpers/admin-customer-review-harness.mjs'

const batch = [review, { ...review, id: '00000000-0000-4000-8000-000000000202', moderation_note: 'Old note' }]
const ids = batch.map(item => item.id)
const find = (tree, type) => findAll(tree, node => node.type === type)[0]

test('bulk rejection sends exactly the selected IDs and shared note in one request', async () => {
  const h = moderationUi(review, { batch, status: 'rejected' })
  assert.equal(h.defaults.moderation_note, '')
  assert.equal(find(h.render(), 'input').props.required, true)
  await h.submit('  Off topic  ')
  assert.deepEqual(h.calls, [['post', '/admin/reviews/bulk-moderate', {
    review_ids: ids, status: 'rejected', moderation_note: 'Off topic',
  }]])
  assert.deepEqual(h.closed, [null])
  assert.equal(h.refreshes.length, 1)
  assert.equal(h.refreshes[0].matcher('/api/catalog/products/ring/reviews?page=2'), true)
})

test('bulk errors retain the form and an in-flight save cannot be repeated', async () => {
  const busy = moderationUi(review, { batch, loading: true })
  await busy.submit('')
  assert.equal(busy.calls.length, 0)
  const h = moderationUi(review, { batch })
  h.fail({ message: 'One or more reviews were not found.' })
  await h.submit('Keep')
  assert.equal(h.closed.length + h.resets.length + h.refreshes.length, 0)
  assert.equal(h.toasts[0][0], 'One or more reviews were not found.')
})

test('a successful bulk approval followed by refresh failure warns without retrying the write', async () => {
  const h = moderationUi(review, { batch })
  h.failRefresh()
  await h.submit('')
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0][2].moderation_note, null)
  assert.equal(h.calls[0][2].status, 'approved')
  assert.deepEqual(h.toasts.map(entry => entry[1]), ['success', 'warning'])
})

test('a changed queue never silently submits a subset or a record from another page', () => {
  const h = readUi()
  Object.assign(h.store.reviews, { checkedIds: ids, moderation: { id: null, status: 'approved' } })
  h.reads.reviews = { data: { data: { items: batch } } }
  assert.deepEqual(find(h.reviews(), 'Moderation').props.batch, batch)
  h.reads.reviews.data.data.items = [review]
  assert.equal(find(h.reviews(), 'Moderation'), undefined)
  h.reads.reviews.error = { status: 403, message: 'Access denied.' }
  assert.equal(find(h.reviews(), 'Table').props.data, undefined)
})

test('view, approve and reject permissions are independent in the queue', () => {
  const h = readUi()
  const access = { role: 'admin', permissions: ['reviews.view'] }
  h.reads.access.data.data = access
  h.reads.reviews = { data: { data: { items: batch } } }
  h.store.reviews.moderation = { id: review.id, status: 'approved' }
  assert.equal(find(h.reviews(), 'Moderation'), undefined)
  access.permissions.push('reviews.reject')
  assert.equal(find(h.reviews(), 'Moderation'), undefined)
  h.store.reviews.moderation.status = 'rejected'
  assert.ok(find(h.reviews(), 'Moderation'))
  access.permissions = []
  assert.equal(find(h.reviews(), 'Table').props.data, undefined)
  assert.equal(h.keys.at(-1), 'reviews:null')
})

test('page, search, rating and status changes discard selection and reset preserves search', () => {
  const store = sourceLoader()('stores/admin-reviews-ui.ts').useAdminReviewsUi
  const state = store.getState
  for (const [action, value] of [['setPage', 2], ['setRating', '4'], ['setSearch', 'ring'], ['setStatus', 'all']]) {
    state().setCheckedIds(ids)
    state().setModeration({ id: null, status: 'approved' })
    state()[action](value)
    assert.deepEqual(state().checkedIds, [])
    assert.equal(state().moderation, null)
  }
  state().resetFilters()
  assert.equal(state().search, 'ring')
  assert.equal(state().rating, 'all')
  assert.equal(state().status, 'pending')
  assert.equal(state().page, 1)
})

test('select page, remove one and approve operates on the remaining selection only', () => {
  const store = sourceLoader()('stores/admin-reviews-ui.ts').useAdminReviewsUi
  const ui = sourceLoader({
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/checkbox': { Checkbox: 'Checkbox' },
    '@/hooks/use-review-permissions': { useReviewPermissions: () => ({ approve: true, reject: false }) },
    '@/stores/hooks/use-admin-reviews': { useStoreAdminReviews: store.getState },
  })
  const { ReviewSelection, ReviewCheckbox } = ui('components/admin/reviews/review-selection.tsx')
  const toolbar = () => ReviewSelection({ items: batch })
  find(toolbar(), 'Checkbox').props.onCheckedChange(true)
  assert.deepEqual(store.getState().checkedIds, ids)
  ReviewCheckbox({ review }).props.onCheckedChange(false)
  assert.deepEqual(store.getState().checkedIds, [batch[1].id])
  assert.equal(find(toolbar(), 'Checkbox').props.checked, 'indeterminate')
  const actions = findAll(toolbar(), node => node.type === 'Button')
  assert.deepEqual(actions.map(node => node.props.children), ['Approve selected', 'Clear selection'])
  actions[0].props.onClick()
  assert.deepEqual(store.getState().moderation, { id: null, status: 'approved' })
})

test('a pending search hides stale rows and suspends the request', () => {
  const h = readUi(() => 'ring')
  h.store.reviews.search = 'chain'
  h.reads.reviews = { data: { data: { items: batch } } }
  assert.equal(find(h.reviews(), 'Table').props.data, undefined)
  assert.equal(h.keys.at(-1), 'reviews:null')
})
