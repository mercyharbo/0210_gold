'use client'

import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { z } from 'zod'
import { adminProductKey, useAdminCategories, useAdminProduct } from '@/hooks/use-admin-endpoint'
import { ProductForm } from './product-form'
import { ProductEditorLoading } from './product-editor-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function ProductEditor({ id = null, duplicateId = null }: { id?: string | null; duplicateId?: string | null }) {
  const { cache } = useSWRConfig()
  const [revision, setRevision] = useState(0)
  const invalidCopy = duplicateId !== null && !z.string().uuid().safeParse(duplicateId).success
  const readId = invalidCopy ? null : id ?? duplicateId
  const categories = useAdminCategories()
  const product = useAdminProduct(readId)
  const error = categories.error || product.error
  const ready = !invalidCopy && Boolean(categories.data?.data && (!readId || product.data?.data))
  const restricted = [categories.error, product.error].some((failure) => failure && [401, 403].includes(failure.status)) || product.error?.status === 404
  const pending = categories.isValidating || product.isValidating

  async function readLatest() {
    const response = await product.mutate()
    // SWR can return cached data after a failed revalidation.
    const failure = id && cache.get(adminProductKey(id))?.error
    if (failure) throw failure
    if (!response?.data || response.data.id !== id) throw new Error('Could not retrieve the current product.')
    return response.data
  }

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
          key={duplicateId ? `copy:${duplicateId}` : id ? `${id}:${revision}` : 'new'}
          readLatest={id ? readLatest : undefined}
          onReload={() => setRevision((value) => value + 1)}
          product={id ? product.data?.data : undefined}
          duplicateOf={duplicateId ? product.data?.data : undefined}
          categories={categories.data.data}
        />
      )}
    </div>
  )
}
