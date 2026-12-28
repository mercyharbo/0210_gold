import { SupplierProcurement } from '@/components/admin/procurement/supplier-procurement'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Supplier procurement', robots: privateRobots }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <SupplierProcurement key={id} orderId={id} />
}
