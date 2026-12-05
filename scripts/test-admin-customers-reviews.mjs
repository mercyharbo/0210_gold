import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const fixtures = load('lib/admin/customer-review-demo.ts')
const schemas = load('lib/validations/admin-customer-review.ts')
const find = (tree, type) => findAll(tree, (node) => node.type === type)[0]

function previewUi() {
  const customer = { search: '', page: 1, setSearch(value) { this.search = value }, setPage() {} }
  const review = { search: '', status: 'pending', rating: 'all', page: 1, selectedId: null, moderation: null,
    setSearch() {}, setStatus() {}, setPage() {} }
  const stubs = {
    '@/stores/hooks/use-admin-customers': { useStoreAdminCustomers: () => customer },
    '@/stores/hooks/use-admin-reviews': { useStoreAdminReviews: () => review },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Header' },
    '../customer-review-shared': { AdminDemoNotice: 'Notice', AdminRecordPagination: 'Pagination' },
    './customers-view': { CustomersView: 'Customers' }, './customers-loading': { CustomersLoading: 'Loading' },
    './customer-card': { CustomerCard: 'Card' }, './reviews-table': { ReviewsTable: 'Reviews' },
    './review-filters': { ReviewFilters: 'Filters' }, './review-detail-sheet': { ReviewDetailSheet: 'Details' },
    './moderation-dialog': { ModerationDialog: 'Moderation' },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/tabs': { Tabs: 'Tabs', TabsContent: 'TabsContent', TabsList: 'TabsList', TabsTrigger: 'TabsTrigger' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
  }
  return { customer, review, load: sourceLoader(stubs) }
}

test('synthetic fixtures satisfy generated-contract runtime schemas without real identities', () => {
  for (const customer of fixtures.demoCustomers) {
    assert.ok(schemas.adminCustomerSchema.safeParse(customer).success)
    assert.ok(customer.profile.email.endsWith('@example.com'))
  }
  for (const review of fixtures.demoReviews) assert.ok(schemas.adminReviewSchema.safeParse(review).success)
  assert.equal(schemas.moderationNoteSchema.safeParse({ moderation_note: 'a'.repeat(2001) }).success, false)
  assert.equal(schemas.adminReviewSchema.safeParse({ ...fixtures.demoReviews[0], rating: 6 }).success, false)
})

test('customer and review previews filter locally, paginate and open selected fixture details', () => {
  const h = previewUi()
  const { CustomersPreview } = h.load('components/admin/customers/customers-preview.tsx')
  let tree = CustomersPreview()
  assert.ok(find(tree, 'Notice'))
  assert.equal(find(tree, 'Customers').props.data.items.length, 6)
  h.customer.search = 'customer13@example.com'
  assert.equal(find(CustomersPreview(), 'Customers').props.data.total, 1)
  h.customer.search = 'no match'
  assert.equal(find(CustomersPreview(), 'Customers').props.data.total, 0)
  const { ReviewsPreview } = h.load('components/admin/reviews/reviews-preview.tsx')
  tree = ReviewsPreview()
  assert.equal(find(tree, 'Reviews').props.data.total, 7)
  h.review.page = 2
  assert.equal(find(ReviewsPreview(), 'Reviews').props.data.items.length, 1)
  h.review.status = 'all'
  h.review.rating = '5'
  assert.equal(find(ReviewsPreview(), 'Reviews').props.data.total, 3)
  h.review.search = 'not found'
  assert.equal(find(ReviewsPreview(), 'Reviews').props.data.total, 0)
  h.review.selectedId = fixtures.demoReviews[0].id
  h.review.moderation = { id: fixtures.demoReviews[0].id, status: 'approved' }
  tree = ReviewsPreview()
  assert.equal(find(tree, 'Details').props.review.id, h.review.selectedId)
  assert.equal(find(tree, 'Moderation').props.review.id, h.review.moderation.id)
})

test('UI stores reset filters and workflow IDs without storing records or request lifecycles', () => {
  const customers = load('stores/admin-customers-ui.ts').useAdminCustomersUi
  customers.getState().setPage(3)
  customers.getState().setSearch('Example')
  assert.equal(customers.getState().page, 1)
  customers.getState().reset()
  assert.equal(customers.getState().search, '')
  const reviews = load('stores/admin-reviews-ui.ts').useAdminReviewsUi
  reviews.getState().setPage(3)
  reviews.getState().setRating('5')
  assert.equal(reviews.getState().page, 1)
  reviews.getState().setModeration({ id: 'x', status: 'approved' })
  reviews.getState().reset()
  assert.equal(reviews.getState().moderation, null)
  assert.equal(reviews.getState().status, 'pending')
})

test('initial skeletons do not replace existing customer records after refresh errors', () => {
  const h = previewUi()
  const { CustomersView } = h.load('components/admin/customers/customers-view.tsx')
  assert.equal(CustomersView({ isLoading: true }).type, 'Loading')
  const data = { items: [fixtures.demoCustomers[0]], total: 1, page: 1, page_size: 6 }
  const tree = CustomersView({ data, isLoading: true, error: 'Refresh failed.', onRetry() {} })
  assert.ok(find(tree, 'Card'))
  assert.equal(find(tree, 'Feedback').props.message, 'Refresh failed.')
})

test('moderation has a disabled confirmation and keyboard form submission cannot write', () => {
  const stubs = {
    '@/stores/hooks/use-admin-reviews': { useStoreAdminReviews: () => ({ moderation: { status: 'approved' }, setModeration() {} }) },
    'react-hook-form': { useForm: () => ({ register: () => ({}), formState: { errors: {} } }) },
  }
  for (const [file, names] of Object.entries({
    dialog: ['Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogDescription', 'DialogFooter'],
    button: ['Button'], label: ['Label'], textarea: ['Textarea'],
  })) stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  const { ModerationDialog } = sourceLoader(stubs)('components/admin/reviews/moderation-dialog.tsx')
  const tree = ModerationDialog({ review: fixtures.demoReviews[0] })
  const submit = findAll(tree, (node) => node.type === 'Button' && node.props.type === 'submit')[0]
  assert.equal(submit.props.disabled, true)
  let prevented = false
  find(tree, 'form').props.onSubmit({ preventDefault() { prevented = true } })
  assert.ok(prevented)
})

test('active preview code has no application requests or legacy components and preserves route errors', () => {
  for (const dir of ['components/admin/customers', 'components/admin/reviews']) {
    for (const file of fs.readdirSync(dir)) {
      const source = fs.readFileSync(`${dir}/${file}`, 'utf8')
      assert.doesNotMatch(source, /useApiRequest|useAdminEndpoint|useApiRead|fetch\(|supabase|analytics/i)
      assert.ok(source.split('\n').length < 200)
      assert.doesNotMatch(source, /text-gray-600|font-light|tracking-|zinc-/)
    }
  }
  for (const route of ['customers', 'customers/[id]', 'reviews']) {
    const source = fs.readFileSync(`app/(admin)/admin/${route}/page.tsx`, 'utf8')
    assert.doesNotMatch(source, /customers-client|reviews-client|AdminUnavailable/)
    assert.match(fs.readFileSync(`app/(admin)/admin/${route}/error.tsx`, 'utf8'), /unstable_retry/)
  }
  assert.match(fs.readFileSync('components/admin/reviews/review-filters.tsx', 'utf8'), /size='md'/)
})
