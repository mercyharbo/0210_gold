import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { customer, moderationUi, readUi, review } from './helpers/admin-customer-review-harness.mjs'

const load = sourceLoader()
const schemas = load('lib/validations/admin-customer-review.ts')
const query = load('lib/admin/customer-review-query.ts')
const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]
const page = (items) => ({ items, total: 30, page: 2, page_size: 24 })

test('runtime schemas accept generated-contract records and reject invalid ones', () => {
  assert.ok(schemas.adminCustomerSchema.safeParse(customer).success)
  assert.ok(schemas.adminReviewSchema.safeParse(review).success)
  assert.ok(schemas.adminReviewSchema.safeParse({ ...review, customer: null, product: null }).success)
  assert.equal(schemas.adminReviewSchema.safeParse({ ...review, rating: 6 }).success, false)
  assert.equal(schemas.moderationNoteSchema.safeParse({ moderation_note: 'a'.repeat(2001) }).success, false)
  assert.equal(schemas.moderationNoteSchema.parse({ moderation_note: `  ${'a'.repeat(2000)}  ` }).moderation_note.length, 2000)
})

test('queries omit "all" filters, trim and cap search, and encode opaque identity IDs', () => {
  assert.equal(query.adminCustomersQuery('  ', 1), 'page=1&page_size=24')
  assert.equal(query.adminCustomersQuery(` ${'a'.repeat(250)} `, 2), `page=2&page_size=24&q=${'a'.repeat(200)}`)
  assert.equal(query.adminCustomerKey('user/1 x'), '/api/admin/customers/user%2F1%20x')
  assert.equal(query.customerOrdersQuery('id&1', 3), 'customer_id=id%261&page=3&page_size=24')
  assert.equal(query.adminReviewsQuery({ search: '', status: 'all', rating: 'all', page: 1 }), 'page=1&page_size=24')
  assert.equal(query.adminReviewsQuery({ search: ' pendant ', status: 'pending', rating: '5', page: 1 }),
    'page=1&page_size=24&status=pending&rating=5&q=pendant')
})

test('moderation refreshes admin, account and public review keys only', () => {
  for (const key of ['/api/admin/reviews?page=1', '/api/account/reviews?page=1', '/api/catalog/products/ring/reviews?page=1']) {
    assert.ok(query.isModeratedReviewKey(key), key)
  }
  for (const key of ['/api/admin/orders?page=1', '/api/admin/customers?page=1', '/api/catalog/products/ring']) {
    assert.equal(query.isModeratedReviewKey(key), false, key)
  }
  assert.equal(query.isAdminReviewKey('/api/account/reviews?page=1'), false)
  const saved = { ...review, status: 'approved' }
  const updated = query.replaceAdminReview(saved)({ success: true, status: 200, data: page([review, { ...review, id: 'other' }]) })
  assert.equal(updated.data.items[0].status, 'approved')
  assert.equal(updated.data.items[1].id, 'other')
  assert.equal(query.replaceAdminReview(saved)(undefined), undefined)
})

test('UI stores reset the page after filter changes and hold no records', () => {
  const customers = load('stores/admin-customers-ui.ts').useAdminCustomersUi
  customers.getState().setPage(3)
  customers.getState().setSearch('Ada')
  assert.equal(customers.getState().page, 1)
  const reviews = load('stores/admin-reviews-ui.ts').useAdminReviewsUi
  reviews.getState().setPage(3)
  reviews.getState().setRating('5')
  assert.equal(reviews.getState().page, 1)
  reviews.getState().setModeration({ id: 'x', status: 'approved' })
  reviews.getState().reset()
  assert.equal(reviews.getState().moderation, null)
})

test('customer directory reads the server page, keeps records on background errors and hides them on 401/403', () => {
  const h = readUi()
  h.store.customers.search = 'ada'
  h.reads.customers = { data: { data: page([customer]) }, error: { status: 500, message: 'Server unavailable.' }, isLoading: false }
  let tree = h.customers()
  assert.equal(h.keys.at(-1), 'customers:page=1&page_size=24&q=ada')
  const view = find(tree, 'Customers')
  assert.equal(view.props.data.total, 30)
  assert.equal(view.props.error, 'Server unavailable.')
  assert.equal(view.props.hasSearch, true)
  h.reads.customers.error = { status: 403, message: 'Administrator access is required.' }
  tree = h.customers()
  assert.equal(find(tree, 'Customers').props.data, undefined)
  assert.equal(find(tree, 'Customers').props.error, 'Administrator access is required.')
})

test('customer detail loads order history only for a visible customer and gives 404 no retry', () => {
  const h = readUi()
  h.reads.customer = { data: undefined, error: { status: 404, message: 'Customer not found.' }, isLoading: false }
  let tree = h.detail('identity_1')
  assert.equal(find(tree, 'Detail').props.error, 'Customer not found.')
  assert.equal(find(tree, 'Detail').props.onRetry, undefined)
  assert.equal(find(tree, 'Orders'), undefined)
  assert.equal(h.keys.at(-1), 'orders:null')
  h.reads.customer = { data: { data: customer }, isLoading: false }
  h.store.customers.orderPage = 2
  tree = h.detail('identity_1')
  assert.equal(h.keys.at(-1), `orders:customer_id=${customer.profile.id}&page=2&page_size=24`)
  assert.ok(find(tree, 'Orders'))
})

test('review queue sends combined filters and finds selected records on the current page only', () => {
  const h = readUi()
  Object.assign(h.store.reviews, { status: 'all', rating: '4', search: 'chain', selectedId: review.id, moderation: { id: review.id, status: 'approved' } })
  h.reads.reviews = { data: { data: page([review]) }, isLoading: false }
  let tree = h.reviews()
  assert.equal(h.keys.at(-1), 'reviews:page=1&page_size=24&rating=4&q=chain')
  assert.equal(find(tree, 'Details').props.review.id, review.id)
  assert.equal(find(tree, 'Moderation').props.review.id, review.id)
  assert.equal(find(tree, 'Table').props.hasFilters, true)
  h.reads.reviews.error = { status: 401, message: 'Sign in again.' }
  tree = h.reviews()
  assert.equal(find(tree, 'Table').props.data, undefined)
  assert.equal(find(tree, 'Details').props.review, undefined)
  assert.equal(find(tree, 'Moderation'), undefined)
})

test('moderation sends the visible PATCH, closes after success and refreshes review caches', async () => {
  const h = moderationUi()
  await h.submit('  Matches the order.  ')
  assert.deepEqual(h.calls[0], ['patch', `/admin/reviews/${review.id}`, { status: 'approved', moderation_note: 'Matches the order.' }])
  assert.deepEqual(h.toasts, [['Review moderation saved.', 'success']])
  assert.deepEqual(h.closed, [null])
  assert.equal(h.refreshes.length, 2)
  assert.equal(h.refreshes[0].options.revalidate, false)
  assert.equal(h.refreshes[0].matcher('/api/account/reviews?page=1'), false)
  assert.equal(h.refreshes[1].matcher('/api/catalog/products/ring/reviews?page=1'), true)
})

test('a blank note is sent as null so an existing note is cleared', async () => {
  const h = moderationUi({ ...review, moderation_note: 'Old note.' })
  assert.deepEqual(h.defaults, { moderation_note: 'Old note.' })
  await h.submit('   ')
  assert.equal(h.calls[0][2].moderation_note, null)
})

test('failed saves keep the dialog and note and show server field errors', async () => {
  const h = moderationUi()
  h.fail({ status: 422, message: 'Check the note.', fieldErrors: { moderation_note: ['Too long.'] } })
  await h.submit('note')
  assert.deepEqual(h.closed, [])
  assert.deepEqual(h.resets, [])
  assert.deepEqual(h.errors, [['moderation_note', { message: 'Too long.' }, { shouldFocus: true }]])
  assert.deepEqual(h.toasts, [['Check the note.', 'failure']])
  assert.equal(h.refreshes.length, 0)
})

test('a refresh failure after a confirmed save is reported as a refresh failure', async () => {
  const h = moderationUi()
  h.failRefresh()
  await h.submit('')
  assert.deepEqual(h.closed, [null])
  assert.equal(h.toasts[0][1], 'success')
  assert.match(h.toasts[1][0], /saved, but refreshing reviews failed/)
  assert.equal(h.toasts[1][1], 'warning')
})

test('a submission in progress cannot be repeated or dismissed', async () => {
  const h = moderationUi(review, { loading: true })
  await h.submit('note')
  assert.equal(h.calls.length, 0)
  const tree = h.render()
  assert.ok(findAll(tree, (node) => node.type === 'Button').every((button) => button.props.disabled))
  find(tree, 'Dialog').props.onOpenChange(false)
  assert.deepEqual(h.closed, [])
})

test('preview fixtures and notices are gone and routes use the connected components', () => {
  for (const dir of ['components/admin/customers', 'components/admin/reviews']) {
    for (const file of fs.readdirSync(dir)) {
      const source = fs.readFileSync(`${dir}/${file}`, 'utf8')
      assert.doesNotMatch(source, /customer-review-demo|demo-pagination|AdminDemoNotice|preview|supabase|analytics/i, file)
      assert.ok(source.split('\n').length < 200, file)
      assert.doesNotMatch(source, /tracking-|zinc-/, file)
    }
  }
  assert.equal(fs.existsSync('lib/admin/customer-review-demo.ts'), false)
  const routes = { customers: 'AdminCustomers', 'customers/[id]': 'AdminCustomerDetail', reviews: 'AdminReviews' }
  for (const [route, component] of Object.entries(routes)) {
    const source = fs.readFileSync(`app/(admin)/admin/${route}/page.tsx`, 'utf8')
    assert.match(source, new RegExp(`<${component}`))
    assert.match(fs.readFileSync(`app/(admin)/admin/${route}/error.tsx`, 'utf8'), /unstable_retry/)
  }
  const dialog = fs.readFileSync('components/admin/reviews/moderation-dialog.tsx', 'utf8')
  assert.match(dialog, /useApiRequest/)
  assert.match(dialog, /execute\('patch', `\/admin\/reviews\//)
})
