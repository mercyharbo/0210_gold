import { InventoryHistory } from '@/components/admin/inventory-history/inventory-history'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Inventory history', robots: privateRobots }

export default function Page() {
  return <InventoryHistory />
}
