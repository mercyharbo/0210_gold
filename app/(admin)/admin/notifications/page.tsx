import { StaffInbox } from '@/components/admin/notifications/staff-inbox'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Staff notifications', robots: privateRobots }

export default function Page() {
  return <StaffInbox />
}
