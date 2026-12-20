export function analyticsMeasurementId() {
  const id = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || ''

  return process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === 'true' && /^G-[A-Z0-9]+$/.test(id) ? id : null
}

export function analyticsPage(pathname: string) {
  const pages: Record<string, string> = {
    '/': 'Home',
    '/shop': 'Shop',
    '/new-arrivals': 'New arrivals',
    '/categories': 'Collections',
    '/about': 'About',
    '/contact': 'Contact',
    '/faq': 'Frequently asked questions',
    '/terms-and-conditions': 'Terms and Conditions',
    '/return-policy': 'Return Policy',
    '/privacy-policy': 'Privacy Policy',
    '/shipping-information': 'Shipping information',
    '/cart': 'Your bag',
    '/checkout': 'Checkout',
    '/payment-status': 'Payment status',
    '/order-success': 'Order confirmation',
  }

  if (pages[pathname]) {
    return { path: pathname, title: pages[pathname] }
  }

  if (/^\/categories\/[a-z0-9-]+$/.test(pathname)) {
    return { path: '/categories/[slug]', title: 'Collection' }
  }

  // Product identity belongs in item_id; never send arbitrary URL segments.
  if (/^\/products\/[a-z0-9-]+$/.test(pathname)) {
    return { path: '/products/[slug]', title: 'Product details' }
  }

  return null
}
