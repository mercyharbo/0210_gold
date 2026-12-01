import assert from 'node:assert/strict'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

test('list impressions wait for consent readiness and actual intersection, then disconnect', () => {
  let ready = false
  let visibilityCallback
  let observed
  let disconnected = 0
  let impressions = 0
  let effects = []
  const refs = []
  const load = sourceLoader({
    react: {
      useRef: (initial) => { const ref = { current: initial }; refs.push(ref); return ref },
      useEffect: (callback) => effects.push(callback),
    },
    '@/stores/hooks/use-store-analytics': { useStoreAnalytics: () => ({ ready }) },
  })
  globalThis.IntersectionObserver = class {
    constructor(callback) { visibilityCallback = callback }
    observe(element) { observed = element }
    disconnect() { disconnected++ }
  }
  const { useAnalyticsImpression } = load('hooks/use-analytics-impression.ts')
  const ref = useAnalyticsImpression(() => impressions++, 'list:shop')
  ref.current = { id: 'real-grid' }
  effects.forEach((effect) => effect())
  assert.equal(observed, undefined)
  assert.equal(impressions, 0)

  ready = true
  effects = []
  const grantedRef = useAnalyticsImpression(() => impressions++, 'list:shop')
  grantedRef.current = { id: 'real-grid' }
  const cleanups = effects.map((effect) => effect())
  assert.equal(observed.id, 'real-grid')
  assert.equal(impressions, 0)
  visibilityCallback([{ isIntersecting: false }])
  assert.equal(impressions, 0)
  visibilityCallback([{ isIntersecting: true }])
  assert.equal(impressions, 1)
  assert.equal(disconnected, 1)
  cleanups.filter(Boolean).forEach((cleanup) => cleanup())
  assert.equal(disconnected, 2)
})
