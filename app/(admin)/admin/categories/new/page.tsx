import { CategoryEditor } from '@/components/admin/categories/category-editor'

export default async function Page({ searchParams }: { searchParams: Promise<{ duplicate?: string | string[] }> }) {
  const { duplicate } = await searchParams
  const duplicateId = typeof duplicate === 'string' ? duplicate : duplicate ? 'invalid' : null
  return <CategoryEditor duplicateId={duplicateId} />
}
