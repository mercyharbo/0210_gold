import { ProductEditor } from '@/components/admin/products/product-editor'

export default async function Page({ searchParams }: { searchParams: Promise<{ duplicate?: string | string[] }> }) {
  const { duplicate } = await searchParams
  const duplicateId = typeof duplicate === 'string' ? duplicate : duplicate ? 'invalid' : null
  return <ProductEditor duplicateId={duplicateId} />
}
