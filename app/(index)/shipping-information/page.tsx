import { ShippingContent } from '@/components/policies/shipping-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Shipping information',
  'Learn about 0210 Gold’s 7-calendar-day delivery estimate from payment, supplier confirmation, local fees and order tracking in Nigeria.',
  '/shipping-information',
)

export default function ShippingPage() {
  return <ShippingContent />
}
