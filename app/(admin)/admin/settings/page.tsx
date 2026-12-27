import { privateRobots } from '@/lib/seo'
import { AdminSettings } from '@/components/admin/settings/admin-settings'

export const metadata = { title: 'Settings', robots: privateRobots }

export default function Page() {
  return <AdminSettings />
}
