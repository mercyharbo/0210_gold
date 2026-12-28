import { AdminInventory } from '@/components/admin/inventory/admin-inventory'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Inventory', robots: privateRobots }

export default function Page() {
  return <AdminInventory />
}
