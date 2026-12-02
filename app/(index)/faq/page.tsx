import { FaqContent } from '@/components/faq/faq-content'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Frequently asked questions',
  'Find answers about choosing 0210 Gold jewellery, product details, prices and customer support.',
  '/faq',
)

export default function FaqPage() {
  return <FaqContent />
}
