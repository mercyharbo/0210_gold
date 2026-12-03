import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server.js'

import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  './neon-server': {
    getNeonAuth: () => { throw new Error('Order UI must not invoke the provider SDK') },
  },
})
const { neonProxy } = load('lib/auth/neon-proxy.ts')
const { analyticsPage } = load('lib/analytics/config.ts')
const { privatePagePaths } = load('lib/seo.ts')

test('order UI reads bypass preview redirects without invoking provider authentication', async () => {
  for (const route of ['/order-success', '/track-order']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await neonProxy(new NextRequest(
        `https://shop.example${route}?reference=untrusted&status=success`, { method },
      ))

      assert.equal(response.headers.get('x-middleware-next'), '1')
      assert.equal(response.headers.get('location'), null)
    }
  }
})

test('opening UI routes does not re-enable legacy order submissions', async () => {
  for (const route of ['/order-success', '/track-order', '/cart', '/checkout']) {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await neonProxy(new NextRequest(`https://shop.example${route}`, { method }))

      assert.equal(response.status, 409)
    }
  }
})

test('order and payment pages keep noindex and sanitize analytics routes', () => {
  for (const route of ['/order-success', '/payment-status', '/track-order']) {
    assert.equal(Boolean(analyticsPage(route)), route !== '/track-order')
    assert.ok(privatePagePaths.includes(route))
  }
})
