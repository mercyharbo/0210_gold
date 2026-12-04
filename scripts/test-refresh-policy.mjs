import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'

function policy() {
  const reads = []
  const load = sourceLoader({
    react: { useCallback: (callback) => callback },
    swr: { default: (key, fetcher, options) => { reads.push({ key, fetcher, options }); return {} } },
  })
  return { load, reads, read: load('hooks/use-api-read.ts').useApiRead }
}

test('ordinary policy disables focus even with overrides; reconnect and manual refresh remain available', () => {
  const h = policy()
  h.read('/api/catalog/categories', { revalidateOnFocus: true, refreshWhenOffline: true })
  const { options } = h.reads.at(-1)
  assert.equal(options.revalidateOnFocus, false)
  assert.equal(options.refreshInterval, 300000)
  assert.equal(options.refreshWhenHidden, true)
  assert.equal(options.refreshWhenOffline, false)
  assert.equal(options.revalidateOnReconnect, undefined)
  assert.equal(options.revalidateOnMount, undefined)
})

// Mock transport lifecycle consumes the real shared SWR options; no browser is simulated.
test('fake timer transport respects five minutes, hidden/offline, null keys and unmount', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const h = policy()
  h.read('/api/catalog/categories')
  const { key, options } = h.reads.at(-1)
  let requests = 0, hidden = true, online = true, mounted = true
  const timer = setInterval(() => {
    if (mounted && key && (online || options.refreshWhenOffline) && (!hidden || options.refreshWhenHidden)) requests++
  }, options.refreshInterval)
  const focus = () => { if (options.revalidateOnFocus) requests++ }
  focus()
  t.mock.timers.tick(299999)
  assert.equal(requests, 0)
  t.mock.timers.tick(1)
  assert.equal(requests, 1)
  online = false
  t.mock.timers.tick(300000)
  assert.equal(requests, 1)
  online = true
  hidden = false
  t.mock.timers.tick(300000)
  assert.equal(requests, 2)
  mounted = false
  t.mock.timers.tick(600000)
  assert.equal(requests, 2)
  clearInterval(timer)
  h.read(null)
  assert.equal(h.reads.at(-1).key, null)
})

test('CSRF stays on demand and only payment confirmation opts into short polling', () => {
  const h = policy()
  h.load('hooks/use-auth-endpoint.ts').useAuthCsrf()
  const csrf = h.reads.at(-1).options
  assert.equal(csrf.refreshInterval, 0)
  assert.equal(csrf.revalidateOnMount, false)
  assert.equal(csrf.revalidateOnReconnect, false)
  const commerce = h.load('hooks/use-commerce-endpoint.ts')
  commerce.useCheckoutOrder('order', 'signed_in')
  assert.equal(h.reads.at(-1).options.refreshInterval, 300000)
  commerce.useCheckoutOrder('order', 'signed_in', true)
  const polling = h.reads.at(-1).options
  assert.equal(polling.refreshInterval({ data: { status: 'awaiting_payment' } }), 5000)
  assert.equal(polling.refreshInterval({ data: { status: 'paid' } }), 0)
  assert.equal(polling.refreshWhenHidden, false)
  commerce.useCheckoutOrder('order', 'signed_in', false)
  assert.equal(h.reads.at(-1).options.refreshInterval, 0)
})
