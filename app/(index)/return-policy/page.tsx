import { ReturnPolicyContent } from '@/components/policies/return-policy-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Returns and refunds',
  'Learn how to cancel a 0210 Gold order, report a problem with jewellery, arrange a return or exchange and check the status of a refund.',
  '/return-policy',
)

export default function ReturnPolicyPage() {
  return <ReturnPolicyContent />
}
