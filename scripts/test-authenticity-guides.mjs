import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { copyProduct } from './helpers/catalog-copy-harness.mjs'

const load = sourceLoader({
  '@/components/ui/accordion': {
    Accordion: 'section', AccordionItem: 'article', AccordionTrigger: 'h2', AccordionContent: 'div',
  },
  '@/components/storefront/navigation-link': { default: 'a' },
  './product-specifications': { ProductSpecifications: () => null },
})
const { ProductInformation } = load('components/catalog/product-information.tsx')
const { guideQuery, isGuideKind } = load('lib/products/admin-guides.ts')
const guide = { kind: 'authenticity', title: 'Shared guidance', content_markdown: '**Instructions**', is_active: true }

function markup(facts, shared) {
  return renderToStaticMarkup(ProductInformation({
    product: { ...copyProduct, authenticity_information: facts, authenticity_guide: shared },
  }))
}

test('authenticity is a separate filter and rejects unexpected kinds', () => {
  assert.equal(isGuideKind('authenticity'), true)
  assert.equal(isGuideKind('invalid'), false)
  assert.equal(new URLSearchParams(guideQuery('authenticity', 1)).get('kind'), 'authenticity')
})

test('storefront combines verified plain text and active shared Markdown in one section', () => {
  const html = markup('Specific <facts>', guide)
  assert.match(html, /Specific &lt;facts&gt;.*Shared guidance.*<strong[^>]*>Instructions<\/strong>/s)
  assert.equal(html.match(/>Authenticity</g).length, 1)
  assert.match(markup(null, guide), /Shared guidance/)
  assert.match(markup('Specific facts', null), /Specific facts/)
})

test('inactive, empty or mismatched guidance stays hidden without hiding product facts', () => {
  for (const item of [null, { ...guide, kind: 'care' }, { ...guide, is_active: false }, { ...guide, content_markdown: ' ' }]) {
    assert.doesNotMatch(markup(null, item), />Authenticity</)
    assert.doesNotMatch(markup('Specific facts', item), /Shared guidance/)
    assert.match(markup('Specific facts', item), /Specific facts/)
  }
})
