import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

async function render(settings) {
  const load = sourceLoader({
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/lib/catalog/home': { readStoreSettings: async () => settings },
  })
  const { default: ContactPage, metadata } = load('app/(index)/contact/page.tsx')
  assert.equal(metadata.title, 'Contact us')
  assert.equal(load('lib/analytics/config.ts').analyticsPage('/contact').title, 'Contact')
  return renderToStaticMarkup(await ContactPage())
}

test('public channels have separate destinations and no street address', async () => {
  const html = await render({
    support_phone: '0800 000 0001',
    whatsapp_number: '+234 800 000 0002',
    support_email: 'help@example.com',
    store_address: 'Private street',
    business_hours: 'Weekdays',
  })
  for (const url of ['tel:+2348000000001', 'https://wa.me/2348000000002', 'mailto:help@example.com']) {
    assert.ok(html.includes('href="' + url + '"'))
  }
  assert.match(html, /Osogbo, Osun State/)
  assert.match(html, /Weekdays/)
  assert.doesNotMatch(html, /Private street/)
  assert.match(html, /for="contact-message"/)
  assert.match(html, /Open WhatsApp/)
  assert.match(html, /Open email app/)
})

test('phone alone never enables messaging or a dead form', async () => {
  const html = await render({ support_phone: '2348000000001' })
  assert.match(html, /tel:\+2348000000001/)
  assert.doesNotMatch(html, /wa.me|textarea|mailto:/)
})

test('missing or unsafe settings leave help links available', async () => {
  for (const settings of [undefined, {
    support_email: 'hello@example.com?bcc=other',
    support_phone: 123,
    whatsapp_number: '08000000000?text=hello',
  }]) {
    const html = await render(settings)
    assert.match(html, /Contact details are/)
    assert.doesNotMatch(html, /tel:|mailto:|wa.me|textarea/)
    for (const path of ['/faq', '/track-order', '/shipping-information', '/return-policy', '/privacy-policy']) {
      assert.ok(html.includes('href="' + path + '"'))
    }
  }
})

test('message stays inside a single encoded draft parameter', () => {
  const { draftUrl, supportDetails } = sourceLoader()('lib/catalog/support.ts')
  const { email, whatsapp } = supportDetails({
    whatsapp_number: '0900 000 0001', support_email: 'help@example.com',
  })
  assert.equal(whatsapp.href, 'https://wa.me/2349000000001')
  const message = 'Gold + ₦ &bcc=someone@example.com #123'
  for (const [destination, key] of [[email.href, 'body'], [whatsapp.href, 'text']]) {
    const url = new URL(draftUrl(destination, message))
    assert.equal(url.searchParams.get(key), message)
    assert.equal(url.searchParams.has('bcc'), false)
    assert.equal(url.hash, '')
  }
})
