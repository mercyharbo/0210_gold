'use client'

import { useAdminCategory } from '@/hooks/use-admin-endpoint'
import { CategoryForm } from './category-form'
import { CategoryEditorLoading } from './category-editor-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function CategoryEditor({ id }: { id: string }) {
  const { data, error, isLoading, isValidating, mutate } = useAdminCategory(id)
  const restricted = error?.status === 401 || error?.status === 403

  function retry() {
    void mutate().catch(() => undefined)
  }

  if (isLoading && !data) {
    return <CategoryEditorLoading />
  }

  return (
    <div className='flex min-w-0 flex-col gap-5'>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />}
      {!data && !error && <ApiFeedback message='Category information is unavailable.' onRetry={retry} isRetrying={isValidating} />}
      {data?.data && !restricted && <CategoryForm key={id} category={data.data} />}
    </div>
  )
}
