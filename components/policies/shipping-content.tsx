import { readStoreSettings } from '@/lib/catalog/home'
import { formatServerMoney } from '@/lib/commerce/money'
import { storeSettingsSchema } from '@/lib/validations/admin-settings'
import type { CatalogSettings } from '@/types/catalog'
import { PolicyArticle, type PolicySection } from './policy-article'

function deliveryCharge(settings?: CatalogSettings) {
  if (!settings) return null

  const { local_shipping_fee: fee, free_shipping_threshold: threshold } = settings
  const hasThreshold = Number(threshold) > 0

  if (Number(fee) === 0) {
    return hasThreshold ? null : 'Delivery is included for eligible local orders.'
  }
  if (hasThreshold) {
    return `Local delivery costs ${formatServerMoney(fee)} per order. We waive the fee when your jewellery subtotal reaches ${formatServerMoney(threshold)}.`
  }
  return `Local delivery costs ${formatServerMoney(fee)} per order.`
}

const processing: PolicySection = {
  title: 'Processing and delivery times',
  paragraphs: [
    'We aim to deliver both in-stock and supplier orders within 7 calendar days of payment. This estimate includes preparation and transit. It is not a guaranteed arrival date.',
    'For pieces marked “In stock”, we check your selection and prepare it for dispatch once payment is confirmed and we accept your order.',
    'For pieces marked “Available to order”, we aim to confirm availability with our supplier within 24 hours of payment. The 7-day estimate includes this check. While your order says “Pending acceptance”, you don’t need to pay again. If we can’t fulfil your order, we’ll contact you and arrange a refund.',
    'When your jewellery reaches us in Nigeria, we check the piece and its weight against your order before packing it for delivery.',
  ],
}

const sections: PolicySection[] = [
  {
    title: 'Your delivery address',
    paragraphs: [
      'Enter the recipient’s name, phone number, street address, locality, local government area and state. Include a helpful landmark or directions if the address is hard to find.',
      'If you need to change the address or recipient, contact us promptly with your order reference. Wait for us to confirm the change, especially if your order is already on its way.',
    ],
  },
  {
    title: 'Tracking your order',
    paragraphs: [
      'Use your order reference to check acceptance, preparation and dispatch updates. Tracking shows the latest recorded status. It does not show the courier’s live location.',
      'For an account order, sign in to the account you used. For guest checkout, use the original browser while guest access is active. Contact us with your reference if you can’t access the order.',
    ],
    link: { href: '/track-order', label: 'Track your order' },
  },
  {
    title: 'Delays and missed deliveries',
    paragraphs: [
      'We’ll let you know about significant delays as soon as we know about them. If your estimated delivery date has passed or you missed a delivery, contact us with your order reference and a working phone number.',
      'We’ll check the available options, including redelivery or collection where possible, and explain any additional charge before you agree. A missed delivery does not remove your rights.',
    ],
  },
  {
    title: 'Damaged, incorrect or missing items',
    paragraphs: [
      'Please check your delivery as soon as you can. If something is wrong, contact us with your order reference and a description of the issue. Keep any packaging you still have. Photos can help, but you can raise a concern without them.',
      'Ask us for return instructions before sending jewellery back. Our return policy explains the next steps. Your statutory rights remain unchanged.',
    ],
  },
]

export async function ShippingContent() {
  const settings = storeSettingsSchema.safeParse(await readStoreSettings()).data
  const coverage = settings?.delivery_coverage.trim()
  const charge = deliveryCharge(settings)
  const delivery: PolicySection = {
    title: 'Delivery areas and fees',
    paragraphs: [
      coverage || 'Checkout supports Nigerian addresses. Please check that we deliver to your area before ordering.',
      charge,
      'Send us the product link and your delivery area to confirm the fee and expected arrival date. If you need the piece for a particular occasion, include the date.',
    ].filter((paragraph): paragraph is string => Boolean(paragraph)),
    link: { href: '/contact', label: 'Check delivery to your area' },
  }

  return (
    <PolicyArticle
      title='Shipping information'
      updatedOn='2026-12-31'
      introduction='Online checkout is currently in test mode. Test orders do not take payment or book a delivery. For help arranging a purchase, contact us directly.'
      sections={[processing, delivery, ...sections]}
      relatedPolicy={{ href: '/return-policy', label: 'Read our Return Policy' }}
    />
  )
}
