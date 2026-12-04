'use client'

import { z } from 'zod'
import { useAdminCategory } from '@/hooks/use-admin-endpoint'
import { CategoryForm } from './category-form'
import { CategoryEditorLoading } from './category-editor-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function CategoryEditor({ id = null, duplicateId = null }: { id?: string | null; duplicateId?: string | null }) {
  const invalidCopy = duplicateId !== null && !z.string().uuid().safeParse(duplicateId).success
  const readId = invalidCopy ? null : id ?? duplicateId
  const { data, error, isLoading, isValidating, mutate } = useAdminCategory(readId)
  const restricted = error && [401, 403, 404].includes(error.status)

  function retry() {
    void mutate().catch(() => undefined)
  }

  if (readId && isLoading && !data) {
    return <CategoryEditorLoading />
  }

  if (!readId && !invalidCopy) return <CategoryForm />

  return (
    <div className='flex min-w-0 flex-col gap-5'>
      {invalidCopy && <ApiFeedback error message='This category copy reference is invalid. Choose Duplicate from the categories table again.' />}
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />}
      {!invalidCopy && !data && !error && <ApiFeedback message='Category information is unavailable.' onRetry={retry} isRetrying={isValidating} />}
      {!invalidCopy && data?.data && !restricted && (
        <CategoryForm
          key={duplicateId ? `copy:${duplicateId}` : id}
          category={id ? data.data : undefined}
          duplicateOf={duplicateId ? data.data : undefined}
        />
      )}
    </div>
  )
}
