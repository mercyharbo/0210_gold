import { privateRobots } from '@/lib/seo'

import { CustomerProfile } from '@/components/profile/customer-profile'

export const metadata = { robots: privateRobots }

export default function ProfilePage() {
  return <CustomerProfile />
}
