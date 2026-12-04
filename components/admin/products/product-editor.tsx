'use client'

import { useAdminCategories, useAdminProduct } from '@/hooks/use-admin-endpoint'
import { ProductForm } from './product-form'
import { ProductEditorLoading } from './product-editor-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function ProductEditor({ id = null }: { id?: string | null }) {
  const categories = useAdminCategories()
  const product = useAdminProduct(id)
  const error = categories.error || product.error
  const ready = Boolean(categories.data?.data && (!id || product.data?.data))
  const restricted = error?.status === 401 || error?.status === 403
  const pending = categories.isValidating || product.isValidating

  function retry() {
    void Promise.all([categories.mutate(), ...(id ? [product.mutate()] : [])]).catch(() => undefined)
  }

  if (!ready && (categories.isLoading || (id && product.isLoading))) {
    return <ProductEditorLoading />
  }

  return (
    <div className='flex min-w-0 flex-col gap-5'>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={pending} />}
      {!error && !ready && <ApiFeedback message='Product information is unavailable.' onRetry={retry} isRetrying={pending} />}
      {ready && !restricted && categories.data?.data && (
        <ProductForm key={id ?? 'new'} product={product.data?.data} categories={categories.data.data} />
      )}
    </div>
  )
}
