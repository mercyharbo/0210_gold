import { FaqContent } from '@/components/faq/faq-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Frequently asked questions',
  'Learn how 0210 Gold prices jewellery in naira, checks availability and handles checkout, order tracking, cancellations and refunds.',
  '/faq',
)

export default function FaqPage() {
  return <FaqContent />
}
