import test from 'node:test'
import assert from 'node:assert/strict'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const id = '00000000-0000-4000-8000-000000000010'
const item = { id, kind: 'order', resource_id: id, is_read: false, message: 'Your order has been accepted.',
  created_at: '2026-12-30T09:00:00Z' }
const page = { account_id: 'buyer', items: [item], page: 1, page_size: 24, total: 25, unread_count: 2 }
const hooks = sourceLoader({ './use-api-read': { useApiRead: (key, options) => ({ key, options }) } })
  ('hooks/use-account-endpoint.ts')
const find = (tree, type, text) => findAll(tree, node =>
  node.type === type && (!text || node.props.children === text))[0]?.props

test('validated account reads have private, paginated keys and require count and identity', () => {
  const { inbox, key } = hooks.useAccountNotifications(2, true)
  assert.equal(key, '/api/account/notifications?page=2&page_size=24&unread_only=true')
  assert.ok(hooks.isAccountInboxKey(key))
  assert.equal(hooks.isAccountInboxKey('/api/admin/notifications?page=1'), false)
  assert.equal(hooks.useAccountNotifications(1, false).key, '/api/account/notifications?page=1&page_size=24')
  assert.equal(inbox.options.refreshWhenHidden, false)
  const schema = inbox.options.schema
  assert.ok(schema.safeParse(page).success)
  for (const fields of [{ unread_count: -1 }, { account_id: '' }, { items: [{ ...item, is_read: 'false' }] }]) {
    assert.equal(schema.safeParse({ ...page, ...fields }).success, false)
  }
  assert.equal(sourceLoader()('lib/analytics/config.ts').analyticsPage('/profile'), null)
})

function harness() {
  const calls = [], toasts = [], refreshes = [], local = []
  let index = 0
  const state = { data: { data: page }, changed: 1, cache: new Map() }
  const ui = sourceLoader({
    react: { useState: initial => {
      const at = index++
      if (!(at in local)) local[at] = initial
      return [local[at], next => { local[at] = next }]
    } },
    swr: { useSWRConfig: () => ({ cache: state.cache, mutate: async match => refreshes.push(match) }) },
    '@/hooks/use-account-endpoint': { ...hooks, useAccountNotifications: (current, unread) =>
      ({ inbox: state, key: hooks.useAccountNotifications(current, unread).key }) },
    '@/hooks/use-api-request': { useApiRequest: () => ({
      loading: state.loading, error: state.writeError,
      execute: async (...args) => {
        calls.push(args)
        if (state.failure) throw state.failure
        return { message: 'Server saved.', data: { changed: state.changed } }
      },
    }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'Confirm' },
    '@/components/catalog/review-pagination': { ReviewPagination: 'Pages' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/checkbox': { Checkbox: 'Checkbox' },
    './profile-notification-list': { ProfileNotificationList: 'List' },
    './profile-order-details-sheet': { ProfileOrderDetailsSheet: 'Sheet' },
  })
  const { ProfileNotificationsTab } = ui('components/profile/profile-notifications-tab.tsx')
  const { ProfileNotificationList } = ui('components/profile/profile-notification-list.tsx')
  function render() {
    index = 0
    return ProfileNotificationsTab({ accountId: 'buyer' })
  }
  function list(values) {
    index = 0
    return ProfileNotificationList({ items: [values] })
  }
  return { calls, toasts, refreshes, state, render, list, local }
}

test('opening an order or review does not write and arbitrary resources cannot open an order', () => {
  const h = harness()
  for (const kind of ['order', 'payment', 'refund', 'fulfilment']) {
    const tree = h.list({ ...item, kind })
    assert.match(JSON.stringify(tree), /10:00 WAT/)
    find(tree, 'Button', 'View order').onClick()
    assert.equal(find(h.list(item), 'Sheet').orderId, id)
  }
  assert.ok(find(h.list({ ...item, kind: 'review' }), 'Button', 'My reviews'))
  assert.equal(find(h.list({ ...item, resource_id: '../other' }), 'Button', 'View order'), undefined)
  assert.equal(find(h.list({ ...item, is_read: true }), 'Button', 'Mark as read'), undefined)
  assert.equal(h.calls.length, 0)
})

test('only visible unread messages can be marked and successful writes refresh customer keys', async () => {
  const h = harness()
  const list = find(h.render(), 'List')
  await list.onRead('other')
  assert.equal(h.calls.length, 0)
  await list.onRead(id)
  assert.deepEqual(h.calls, [['patch', '/account/notifications/' + id, { is_read: true }]])
  assert.deepEqual(h.toasts, [['Server saved.', 'success']])
  assert.ok(h.refreshes[0]('/api/account/notifications?page=1'))
  h.state.loading = true
  await find(h.render(), 'List').onRead(id)
  assert.equal(h.calls.length, 1)
})

test('mark all requires confirmation, keeps failures open and distinguishes refresh failures', async () => {
  const h = harness()
  const confirm = async () => {
    find(h.render(), 'Confirm').onConfirm()
    await new Promise(resolve => setImmediate(resolve))
  }
  await confirm()
  assert.equal(h.calls.length, 0)
  find(h.render(), 'Button', 'Mark all as read').onClick()
  h.state.failure = new Error('Try again.')
  await confirm()
  assert.deepEqual(h.toasts.at(-1), ['Try again.', 'failure'])
  assert.ok(find(h.render(), 'Confirm').isOpen)
  h.state.failure = undefined
  h.state.changed = -1
  await confirm()
  assert.equal(h.refreshes.length, 0)
  assert.ok(find(h.render(), 'Confirm').isOpen)
  h.state.changed = 2
  h.state.cache.set(hooks.useAccountNotifications(1, false).key, { error: new Error() })
  await confirm()
  assert.deepEqual(h.calls.at(-1), ['post', '/account/notifications/read-all'])
  assert.equal(h.toasts.at(-1)[1], 'warning')
  assert.equal(find(h.render(), 'Confirm').isOpen, false)
})

test('unread pagination resets after clearing the last item and empty inbox is distinct from loading', async () => {
  const h = harness()
  find(h.render(), 'Checkbox').onCheckedChange(true)
  find(h.render(), 'Pages').onPageChange(2)
  h.state.data.data = { ...page, page: 2 }
  await find(h.render(), 'List').onRead(id)
  assert.deepEqual(h.local[0], { page: 1, unreadOnly: true })
  h.state.data.data = { ...page, items: [], total: 0, unread_count: 0 }
  assert.match(JSON.stringify(h.render()), /caught up/)
  h.state.data = undefined
  h.state.isLoading = true
  assert.match(JSON.stringify(h.render()), /Loading notifications/)
})

test('account mismatch and authorization errors suppress private data and actions', () => {
  const h = harness()
  h.state.data.data = { ...page, account_id: 'other' }
  assert.equal(find(h.render(), 'List'), undefined)
  h.state.data.data = page
  for (const status of [401, 403, 409]) {
    h.state.error = { status, message: 'Access denied.' }
    assert.equal(find(h.render(), 'List'), undefined)
    assert.equal(find(h.render(), 'Feedback').message, 'Access denied.')
    assert.equal(find(h.render(), 'Button', 'Mark all as read'), undefined)
  }
})
