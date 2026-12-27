import { PricingHistory } from '@/components/admin/gold-pricing/history/pricing-history'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Pricing history', robots: privateRobots }

export default function Page() {
  return <PricingHistory />
}
