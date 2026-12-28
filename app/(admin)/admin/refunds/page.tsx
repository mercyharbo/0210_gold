import { RefundQueue } from '@/components/admin/refunds/refund-queue'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Refunds', robots: privateRobots }

export default function Page() {
  return <RefundQueue />
}
