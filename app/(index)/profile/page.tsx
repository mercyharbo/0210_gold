import { CustomerProfile } from '@/components/profile/customer-profile'

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { tab } = await searchParams

  return <CustomerProfile requestedTab={typeof tab === 'string' ? tab : null} />
}
