import { PrivacyContent } from '@/components/policies/privacy-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Privacy Policy',
  'Learn how 0210 Gold handles account information, cookies, optional analytics and privacy requests.',
  '/privacy-policy',
)

export default function PrivacyPage() {
  return <PrivacyContent />
}
