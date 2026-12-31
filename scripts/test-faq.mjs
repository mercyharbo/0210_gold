import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  '@/components/storefront/navigation-link': { default: 'Link' },
  '@/components/ui/accordion': {
    Accordion: 'Accordion',
    AccordionItem: 'Item',
    AccordionTrigger: 'Trigger',
    AccordionContent: 'Answer',
  },
  '@/components/ui/button': { Button: 'Button' },
})
const { FaqContent } = load('components/faq/faq-content.tsx')
const content = FaqContent()
const elements = type => findAll(content, node => node.type === type)

test('FAQ structured data matches each visible question and answer in order', () => {
  const [script] = elements('script')
  assert.equal(script.props.type, 'application/ld+json')
  const schema = JSON.parse(script.props.dangerouslySetInnerHTML.__html)
  assert.equal(schema['@type'], 'FAQPage')
  const items = elements('Item')
  assert.ok(items.length > 0)
  assert.equal(new Set(items.map(item => item.key)).size, items.length)
  assert.deepEqual(schema.mainEntity, items.map(item => {
    const [trigger, answer] = item.props.children
    assert.equal(trigger.type, 'Trigger')
    assert.equal(answer.type, 'Answer')
    return {
      '@type': 'Question',
      name: trigger.props.children,
      acceptedAnswer: { '@type': 'Answer', text: answer.props.children },
    }
  }))
})

test('FAQ groups have headings, valid support routes and a visible test checkout notice', () => {
  assert.equal(elements('h1').length, 1)
  const labels = elements('h2').map(node => node.props.id).filter(Boolean)
  assert.deepEqual(elements('section').map(node => node.props['aria-labelledby']).filter(Boolean), labels)
  assert.equal(elements('Accordion').length, labels.length)
  assert.match(elements('p')[0].props.children[0], /test mode/)
  const paths = new Set(elements('Link').map(link => link.props.href))
  for (const route of ['/contact', '/shop', '/track-order', '/shipping-information', '/return-policy']) {
    assert.ok(paths.has(route))
    assert.ok(fs.existsSync('app/(index)' + route + '/page.tsx'))
  }
  const { metadata } = load('app/(index)/faq/page.tsx')
  assert.equal(metadata.title, elements('h1')[0].props.children)
  assert.equal(metadata.description, metadata.openGraph.description)
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/faq').title, metadata.title)
})
