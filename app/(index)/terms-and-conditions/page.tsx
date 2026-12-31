import { TermsContent } from '@/components/policies/terms-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Terms and Conditions',
  'Read how 0210 Gold calculates jewellery prices, verifies payments and accepts orders. Find delivery estimates, cancellation options and refund terms.',
  '/terms-and-conditions',
)

export default function TermsPage() {
  return <TermsContent />
}
