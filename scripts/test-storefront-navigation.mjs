import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

import { sourceLoader } from './helpers/load-typescript.mjs'

test('navigation preserves native Link props, click handlers and Next pending state', () => {
  let pending = false
  const load = sourceLoader({
    'next/link': { default: 'next-link', useLinkStatus: () => ({ pending }) },
    './navigation-feedback': { NavigationFeedback: 'feedback' },
  })
  const NavigationLink = load('components/storefront/navigation-link.tsx').default
  const handleSelect = () => {}
  const link = NavigationLink({ href: '/shop?q=gold', target: '_blank', onClick: handleSelect, children: 'Shop' })

  assert.equal(link.type, 'next-link')
  assert.equal(link.props.href, '/shop?q=gold')
  assert.equal(link.props.target, '_blank')
  assert.equal(link.props.onClick, handleSelect)
  assert.match(link.props.className, /cursor-pointer/)
  const Feedback = link.props.children[1].type
  assert.equal(Feedback().props.pending, false)
  pending = true
  assert.equal(Feedback().props.pending, true)
})

test('idle navigation does not access document; pending feedback is a non-blocking accessible portal', (t) => {
  const target = {}
  const load = sourceLoader({ 'react-dom': { createPortal: (element, container) => ({ element, container }) } })
  const { NavigationFeedback } = load('components/storefront/navigation-feedback.tsx')

  assert.equal(NavigationFeedback({ pending: false }), null)
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { body: target } })
  t.after(() => {
    if (previousDocument) {
      Object.defineProperty(globalThis, 'document', previousDocument)
    } else {
      delete globalThis.document
    }
  })
  const portal = NavigationFeedback({ pending: true })
  assert.equal(portal.container, target)
  assert.equal(portal.element.props.role, 'status')
  assert.match(portal.element.props.className, /pointer-events-none/)
  assert.match(JSON.stringify(portal), /motion-reduce:animate-none/)
  assert.match(JSON.stringify(portal), /sr-only/)
  assert.doesNotMatch(JSON.stringify(portal), /right-4|bg-\[#/)
})

test('search reads only while open and uses the existing public catalog query', () => {
  const reads = []
  const load = sourceLoader({ './use-api-read': { useApiRead: (key, options) => reads.push({ key, options }) } })
  const { useCatalogSearch } = load('hooks/use-catalog-endpoint.ts')

  useCatalogSearch('Gold & rings', false)
  useCatalogSearch('Gold & rings', true)
  assert.equal(reads[0].key, null)
  const url = new URL(reads[1].key, 'https://example.invalid')
  assert.equal(url.pathname, '/api/catalog/products')
  assert.equal(url.searchParams.get('q'), 'Gold & rings')
  assert.equal(url.searchParams.get('page_size'), '4')
  assert.equal(reads[1].options.revalidateOnFocus, false)
})

test('settings cannot block the storefront shell and footer policy targets remain distinct', () => {
  const layout = fs.readFileSync('app/(index)/layout.tsx', 'utf8')
  assert.doesNotMatch(layout, /await readStoreSettings/)
  assert.match(layout, /<Suspense fallback={<StorefrontFooter \/>}>/)
  const footer = fs.readFileSync('components/storefront/footer.tsx', 'utf8')
  for (const path of ['terms-and-conditions', 'return-policy', 'privacy-policy', 'shipping-information']) {
    assert.ok(footer.includes(`href='/${path}'`))
  }
  assert.match(footer, /pointer-events-none.*select-none/)
  assert.match(footer, /\[&_a\]:min-h-11/)
  assert.doesNotMatch(footer, /auth\/preview/)
})
