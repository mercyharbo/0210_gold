import { ProductDetails } from '@/components/admin/products/product-details'
import { privateRobots } from '@/lib/seo'

export const metadata = { title: 'Product details', robots: privateRobots }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProductDetails id={id} />
}
