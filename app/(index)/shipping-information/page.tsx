import { ShippingContent } from '@/components/policies/shipping-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Shipping information',
  'Find out what to confirm about delivery availability, charges and recipient details, and how to get shipping support.',
  '/shipping-information',
)

export default function ShippingPage() {
  return <ShippingContent />
}
