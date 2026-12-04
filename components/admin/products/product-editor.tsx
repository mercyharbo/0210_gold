'use client'

import { z } from 'zod'
import { useAdminCategories, useAdminProduct } from '@/hooks/use-admin-endpoint'
import { ProductForm } from './product-form'
import { ProductEditorLoading } from './product-editor-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function ProductEditor({ id = null, duplicateId = null }: { id?: string | null; duplicateId?: string | null }) {
  const invalidCopy = duplicateId !== null && !z.string().uuid().safeParse(duplicateId).success
  const readId = invalidCopy ? null : id ?? duplicateId
  const categories = useAdminCategories()
  const product = useAdminProduct(readId)
  const error = categories.error || product.error
  const ready = !invalidCopy && Boolean(categories.data?.data && (!readId || product.data?.data))
  const restricted = [categories.error, product.error].some((failure) => failure && [401, 403].includes(failure.status)) || product.error?.status === 404
  const pending = categories.isValidating || product.isValidating

  function retry() {
    void Promise.all([categories.mutate(), ...(readId ? [product.mutate()] : [])]).catch(() => undefined)
  }

  if (!invalidCopy && !ready && (categories.isLoading || (readId && product.isLoading))) {
    return <ProductEditorLoading />
  }

  return (
    <div className='flex min-w-0 flex-col gap-5'>
      {invalidCopy && <ApiFeedback error message='This product copy reference is invalid. Choose Duplicate from the products table again.' />}
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={pending} />}
      {!invalidCopy && !error && !ready && <ApiFeedback message='Product information is unavailable.' onRetry={retry} isRetrying={pending} />}
      {ready && !restricted && categories.data?.data && (
        <ProductForm
          key={duplicateId ? `copy:${duplicateId}` : id ?? 'new'}
          product={id ? product.data?.data : undefined}
          duplicateOf={duplicateId ? product.data?.data : undefined}
          categories={categories.data.data}
        />
      )}
    </div>
  )
}
