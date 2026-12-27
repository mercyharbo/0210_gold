import { AdminGoldRates } from '@/components/admin/gold-rates'

export const metadata = {
  title: 'Gold pricing',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <AdminGoldRates />
}
