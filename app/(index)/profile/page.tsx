import { privateRobots } from '@/lib/seo'

import { CustomerProfile } from '@/components/profile/customer-profile'

export const metadata = {
  title: 'My account',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default function ProfilePage() {
  return <CustomerProfile />
}
