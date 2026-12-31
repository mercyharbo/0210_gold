import { PrivacyContent } from '@/components/policies/privacy-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Privacy Policy',
  'See how 0210 Gold uses account and guest checkout details, sends order updates and handles cookies, optional analytics and privacy requests.',
  '/privacy-policy',
)

export default function PrivacyPage() {
  return <PrivacyContent />
}
