import { z } from 'zod'
import { RecordSale } from '@/components/admin/record-sale/record-sale'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Record sale', robots: privateRobots }

type PageProps = {
  searchParams: Promise<{ product_id?: string | string[] }>
}

export default async function Page({ searchParams }: PageProps) {
  const { product_id } = await searchParams
  const product = z.uuid().safeParse(product_id)

  return <RecordSale initialProductId={product.data} />
}
