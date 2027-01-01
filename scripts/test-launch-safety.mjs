import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { sourceLoader } from './helpers/load-typescript.mjs'

test('retired links cannot confirm payments or redirect customers', async () => {
  const { GET } = sourceLoader()('app/api/paystack/verify/route.ts')
  const response = await GET()
  assert.equal(response.status, 410)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal((await response.json()).error.code, 'PAYMENT_ROUTE_RETIRED')
})

test('checkout shows the sandbox warning and real purchase contact before collecting details', () => {
  const load = sourceLoader({
    '@/components/storefront/navigation-link': { default: 'a' },
    '@/components/ui/api-feedback': { ApiFeedback: 'p' },
    '@/components/checkout/checkout-loading': { CheckoutLoading: 'div' },
    '@/components/checkout/checkout-details-form': { CheckoutDetailsForm: 'form' },
    '@/hooks/use-account-endpoint': { useAccountProfile: () => ({ isLoading: false, error: { status: 401 } }) },
    '@/stores/hooks/use-cart': { useCart: () => ({ isHydrated: true }) },
    '@/lib/commerce/checkout-state': { checkoutIdentity: () => ({ ready: true, checkoutType: 'guest' }) },
  })
  const { CheckoutForm } = load('app/(index)/checkout/checkout-form.tsx')
  const html = renderToStaticMarkup(CheckoutForm())
  assert.match(html, /Test checkout only/)
  assert.match(html, /href="\/contact"/)
  assert.ok(html.indexOf('<form') > html.indexOf('Use test details only'))
})
