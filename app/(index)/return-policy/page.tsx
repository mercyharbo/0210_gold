import { ReturnPolicyContent } from '@/components/policies/return-policy-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Return Policy',
  'Learn how to contact 0210 Gold about jewellery returns, item concerns, refunds and exchanges, and your consumer rights.',
  '/return-policy',
)

export default function ReturnPolicyPage() {
  return <ReturnPolicyContent />
}
