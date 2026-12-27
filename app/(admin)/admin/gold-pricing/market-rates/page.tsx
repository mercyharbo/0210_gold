import { MarketRates } from '@/components/admin/gold-pricing/market/market-rates'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Market rates', robots: privateRobots }

export default function Page() {
  return <MarketRates />
}
