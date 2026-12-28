import { OrderRefund } from '@/components/admin/refunds/order-refund'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Refund management', robots: privateRobots }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <OrderRefund key={id} orderId={id} />
}
