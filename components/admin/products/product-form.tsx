'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import { applyProductErrors } from '@/lib/products/product-errors'
import { ApiError } from '@/lib/api/client'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { duplicateProductValues } from '@/lib/catalog/duplicate'
import { productFormSchema, productFormValues, productPayload, type ProductFormValues, type ProductWrite } from '@/lib/validations/admin-product'
import type { CatalogCategory, CatalogProduct } from '@/types/catalog'
import { ProductGeneralFields } from './product-general-fields'
import { ProductDescriptions } from './product-descriptions'
import { ProductHighlights } from './product-highlights'
import { ProductSpecifications } from './product-specifications'
import { ProductImages } from './product-images'
import { ProductPricingFields } from './product-pricing-fields'
import { ProductGuidesCard } from './product-guides-card'
import { ProductAuthenticity } from './product-authenticity'
import { ProductRelatedSelector } from './product-related-selector'
import { ProductClassification } from './product-classification'
import { ProductInventorySource } from './product-inventory-source'

export function ProductForm({
  product,
  duplicateOf,
  categories,
}: {
  product?: CatalogProduct
  duplicateOf?: CatalogProduct
  categories: CatalogCategory[]
}) {
  const router = useRouter()
  const { cache, mutate } = useSWRConfig()
  const { toast } = useToast()
  const initialStock = useRef(product?.stock)
  const saving = useRef(false)
  const editingVariants = Boolean(product?.variant_revision || product?.variants?.length)
  const [uploading, setUploading] = useState(false)
  const { execute, loading } = useApiRequest<CatalogProduct, ProductWrite>()
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: duplicateOf ? duplicateProductValues(duplicateOf) : productFormValues(product),
  })
  const busy = loading || uploading || form.formState.isSubmitting

  async function handleCreateProduct(values: ProductFormValues) {
    const payload = productPayload(values)
    return execute('post', '/admin/products', payload)
  }

  async function handleUpdateProduct(values: ProductFormValues) {
    if (!product) throw new Error('Product unavailable.')
    const payload = productPayload(values)
    if (!product.uses_gold_options && !values.uses_gold_options && !values.uses_variants) {
      payload.expected_stock = initialStock.current
    }
    return execute('put', `/admin/products/${encodeURIComponent(product.id)}`, payload)
  }

  async function saveProduct(values: ProductFormValues) {
    if (uploading || saving.current || editingVariants) return
    const category = categories.find((item) => item.id === values.category_id)
    if (!product && !category?.sku_code?.trim()) {
      form.setError('category_id', { message: 'Choose a category with a configured SKU code.' }, { shouldFocus: true })
      return
    }
    if (values.status === 'active' && !category?.is_active) {
      form.setError('category_id', { message: 'Choose an active category to publish.' }, { shouldFocus: true })
      return
    }
    if (!product && values.is_gold_karat_priced && !values.uses_gold_options) {
      form.setError('uses_gold_options', { message: 'Choose gold options or fixed price before creating this product.' })
      document.getElementById('pricing-method')?.focus()
      return
    }
    saving.current = true
    try {
      const response = product ? await handleUpdateProduct(values) : await handleCreateProduct(values)
      if (!response.data?.id) throw new Error('The server did not return the saved product.')
      form.reset(productFormValues(response.data))
      toast(response.message || 'Product saved successfully.', 'success')
    } catch (error) {
      saving.current = false
      if (error instanceof ApiError) {
        applyProductErrors(form, values, error)
        if (error.code === 'STOCK_CHANGED' && product) {
          void mutate(`/api/admin/products/${encodeURIComponent(product.id)}`).catch(() => undefined)
        }
      }
      toast(error instanceof Error ? error.message : 'Unable to save the product.', 'failure')
      return
    }
    // Revalidation is separate: a saved product must never be submitted again on refresh failure.
    try {
      await mutate((key) => affectedCatalogKey(key, 'products'))
      if ([...cache.keys()].some((key) => affectedCatalogKey(key, 'products') && cache.get(key)?.error)) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Product saved, but refreshing failed. Refresh the list.', 'warning')
    }
    router.push('/admin/products')
    router.refresh()
  }

  function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    return form.handleSubmit(saveProduct, (errors) => {
      if (Object.keys(errors)[0] === 'images') document.getElementById('product-images-button')?.focus()
    })(event)
  }

  if (editingVariants) {
    return <p role='status'>This product has saved variants. Editing is unavailable until variant inventory editing is supported.</p>
  }

  const actionButtons = (
    <div className='flex shrink-0 gap-3'>
      <Button type='button' variant='outline' disabled={busy} onClick={() => router.push('/admin/products')} className='h-11 flex-1 rounded-md px-5 sm:flex-none'>
        Cancel
      </Button>
      <Button type='submit' disabled={busy || !categories.length} aria-busy={busy} className='h-11 flex-1 rounded-md bg-secondary px-5 text-primary-foreground hover:bg-primary sm:flex-none'>
        {uploading ? 'Uploading...' : busy ? 'Saving...' : 'Save product'}
      </Button>
    </div>
  )

  return (
    <section className='flex flex-col gap-6'>
      <FormProvider {...form}>
        <form onSubmit={handleSaveProduct} noValidate className='flex flex-col gap-6'>
          <div className='flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-start'>
            <AdminPageHeader
              title={product ? 'Edit product' : duplicateOf ? 'Duplicate product' : 'Create product'}
              description='Manage product details, images, descriptions, pricing and availability.'
            />
            {actionButtons}
          </div>

          {duplicateOf && (
            <p role='status' className='text-sm leading-6'>
              Copy of {duplicateOf.name}. Review the name and slug before saving. This draft starts with zero stock and reuses existing images. The original product is unchanged.
            </p>
          )}
          {(product ?? duplicateOf)?.pricing_type === 'price_on_request' && (
            <p role='alert' className='text-sm'>Choose supported pricing before saving or publishing this legacy draft.</p>
          )}
          {duplicateOf?.is_gold_karat_priced && !duplicateOf.uses_gold_options && (
            <p className='text-sm'>This source uses legacy gold pricing. Choose gold options or a fixed price before saving the copy.</p>
          )}

          <fieldset disabled={busy} className='grid min-w-0 items-start gap-6 lg:grid-cols-3'>
            <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
              <ProductGeneralFields categories={categories} autoSlug={!product} savedSku={product?.sku} />
              <ProductImages disabled={busy} onBusy={setUploading} />
              <ProductDescriptions />
              <ProductHighlights />
              <ProductSpecifications />
              <ProductPricingFields editing={Boolean(product)} lockedGoldOptions={Boolean(product?.uses_gold_options && product.status !== 'draft')} />
              <ProductGuidesCard />
              <ProductAuthenticity />
              <ProductRelatedSelector currentProductId={product?.id} />
            </div>

            <div className='flex min-w-0 flex-col gap-6'>
              <ProductClassification />
              <ProductInventorySource />
            </div>
          </fieldset>

          {uploading && <p role='status' className='text-sm'>Uploading and validating images...</p>}

          <div className='flex justify-end border-t border-border pt-6'>
            {actionButtons}
          </div>
        </form>
      </FormProvider>
    </section>
  )
}
