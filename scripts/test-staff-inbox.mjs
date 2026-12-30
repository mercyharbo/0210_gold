import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const load = sourceLoader()
const { destination, isInboxKey } = load('lib/admin/notifications.ts')
const { canOpenAdminPage } = load('lib/admin/page-access.ts')
const admin = (...permissions) => ({ role: 'admin', permissions })
const id = '00000000-0000-4000-8000-000000000010'
const item = { id, kind: 'order', resource_id: id, is_read: false,
  message: 'A paid order needs acceptance.', created_at: '2026-12-30T09:00:00Z' }
const page = { items: [item], page: 1, page_size: 24, total: 1 }

test('staff only, private metadata and no analytics', () => {
  const path = '/admin/notifications'
  assert.ok(canOpenAdminPage(admin(), path))
  assert.equal(canOpenAdminPage({ role: 'customer', permissions: [] }, path), false)
  assert.equal(canOpenAdminPage(undefined, path), false)
  assert.equal(load('lib/analytics/config.ts').analyticsPage(path), null)
  const route = sourceLoader({ '@/components/admin/notifications/staff-inbox': {} })('app/(admin)/admin/notifications/page.tsx')
  assert.equal(route.metadata.robots.index, false)
})

test('only permitted local destinations are linked', () => {
  for (const kind of ['order', 'payment_exception', 'refund', 'review', 'low_stock']) {
    assert.equal(destination({ ...item, kind }, admin()), null)
  }
  const viewer = admin('orders.view')
  assert.equal(destination(item, viewer).href, '/admin/orders/' + id)
  assert.equal(destination({ ...item, resource_id: '../other' }, viewer), null)
  assert.equal(destination({ ...item, kind: 'refund' }, viewer), null)
  assert.equal(destination({ ...item, kind: 'refund' }, admin('orders.view', 'orders.manage_refunds')).href,
    '/admin/orders/' + id + '/refund')
  assert.equal(destination({ ...item, kind: 'review' }, admin('reviews.view')).href, '/admin/reviews')
  assert.equal(destination({ ...item, kind: 'unknown' }, { role: 'super_admin' }), null)
})

test('unread badge and list use validated, paginated SWR reads', () => {
  const read = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
    ('hooks/use-admin-endpoint.ts').useAdminNotifications
  assert.equal(read(1, true, 1).key, '/api/admin/notifications?page=1&page_size=1&unread_only=true')
  const { key, options } = read(3, false)
  assert.equal(key, '/api/admin/notifications?page=3&page_size=24')
  assert.equal(options.refreshWhenHidden, false)
  assert.ok(options.schema.safeParse(page).success)
  assert.equal(options.schema.safeParse({ ...page, items: [{ ...item, is_read: 'false' }] }).success, false)
  assert.ok(isInboxKey(key))
  assert.equal(isInboxKey('/api/account/notifications?page=1'), false)
})

function harness() {
  const calls = [], toasts = [], refreshes = []
  const state = { confirm: false, inbox: { data: { data: page } }, unread: { data: { data: page } }, cache: new Map() }
  const ui = sourceLoader({
    react: { useState: value => [value === false ? state.confirm : value, next => { state.confirm = next }] },
    swr: { useSWRConfig: () => ({ cache: state.cache, mutate: async match => refreshes.push(match) }) },
    '@/hooks/use-admin-endpoint': { useAdminNotifications: (_, unread) => unread ? state.unread : state.inbox },
    '@/hooks/use-api-request': { useApiRequest: () => ({
      loading: state.loading, error: state.error,
      execute: async (...args) => {
        calls.push(args)
        if (state.failure) throw state.failure
        return { message: 'Server saved.' }
      },
    }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/admin-filter-sheet': {},
    '@/components/admin/admin-page-header': {},
    '@/components/admin/customer-review-shared': {},
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/checkbox': {},
    '@/components/ui/dialog': { Dialog: 'Dialog' },
    './inbox-list': { InboxList: 'List' },
    './inbox-loading': { InboxLoading: 'Loading' },
  })
  const { StaffInbox } = ui('components/admin/notifications/staff-inbox.tsx')
  const find = (type, text) => findAll(StaffInbox(), node =>
    node.type === type && (!text || node.props.children === text))[0]?.props
  return { state, calls, toasts, refreshes, find }
}

test('explicit single read only accepts an unread ID on this page and refreshes the badge', async () => {
  const h = harness()
  const list = h.find('List')
  await list.onRead('other')
  assert.equal(h.calls.length, 0)
  await list.onRead(id)
  assert.deepEqual(h.calls, [['patch', '/admin/notifications/' + id, { is_read: true }]])
  assert.equal(h.toasts[0][0], 'Server saved.')
  assert.ok(h.refreshes[0]('/api/admin/notifications?unread_only=true'))
})

test('read all requires confirmation, retains failed intent and distinguishes a refresh failure', async () => {
  const h = harness()
  h.find('Button', 'Mark all as read').onClick()
  assert.ok(h.find('Dialog').open)
  assert.equal(h.calls.length, 0)
  h.state.failure = Error('Try again later.')
  await h.find('Button', 'Confirm').onClick()
  assert.equal(h.toasts[0][0], 'Try again later.')
  assert.ok(h.find('Dialog').open)
  h.state.failure = null
  h.state.cache.set('/api/admin/notifications?page=1', { error: Error() })
  await h.find('Button', 'Confirm').onClick()
  assert.deepEqual(h.calls[1], ['post', '/admin/notifications/read-all'])
  assert.equal(h.state.confirm, false)
  assert.equal(h.toasts.at(-1)[1], 'warning')
})

test('authorization failures hide cached staff messages and disable bulk confirmation', () => {
  for (const source of ['unread', 'inbox', 'mutation']) {
    const h = harness()
    const error = { status: 403, message: 'Access denied.' }
    if (source === 'mutation') h.state.error = error
    else h.state[source].error = error
    assert.equal(h.find('List'), undefined)
    assert.equal(h.find('Feedback').message, error.message)
    assert.equal(h.find('Dialog').open, false)
  }
})
