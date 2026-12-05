import { CustomerDetailPreview } from '@/components/admin/customers/customer-detail-preview'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  return <CustomerDetailPreview customerId={id} />
}
