import { AdminCustomerDetail } from '@/components/admin/customers/admin-customer-detail'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return <AdminCustomerDetail customerId={id} />
}
