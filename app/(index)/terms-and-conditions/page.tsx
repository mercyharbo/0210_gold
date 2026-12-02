import { TermsContent } from '@/components/policies/terms-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Terms and Conditions',
  'Read the terms for using 0210 Gold and purchasing jewellery, including prices, orders, delivery and customer support.',
  '/terms-and-conditions',
)

export default function TermsPage() {
  return <TermsContent />
}
