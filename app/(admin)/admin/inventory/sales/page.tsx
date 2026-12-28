import { ExternalSales } from '@/components/admin/external-sales/external-sales'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'External sales', robots: privateRobots }

export default function Page() {
  return <ExternalSales />
}
