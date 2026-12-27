import { PricingCalculator } from '@/components/admin/gold-pricing/calculator/pricing-calculator'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Pricing calculator', robots: privateRobots }

export default function Page() {
  return <PricingCalculator />
}
