import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ExternalSaleDetail } from '@/components/admin/sale-detail/external-sale-detail'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'External sale details', robots: privateRobots }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) notFound()

  return <ExternalSaleDetail key={id.data} id={id.data} />
}
