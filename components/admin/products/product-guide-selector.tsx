'use client'

import { useState } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Eye, EyeOff, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { MarkdownContent } from '@/components/shared/markdown-content'
import { useAdminProductGuide, useAdminProductGuides } from '@/hooks/use-admin-endpoint'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { guideQuery } from '@/lib/products/admin-guides'
import type { CatalogGuide } from '@/types/catalog'

const PAGE_SIZE = 24

export function ProductGuideSelector({
  name,
  kind,
  label,
  placeholder,
}: {
  name: 'care_guide_id' | 'size_guide_id'
  kind: CatalogGuide['kind']
  label: string
  placeholder: string
}) {
  const { control, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const [page, setPage] = useState(1)
  const [showPreview, setShowPreview] = useState(false)
  const selectedId = useWatch({ control, name }) ?? ''
  const guides = useAdminProductGuides(guideQuery(kind, page))
  const pageItems = guides.data?.data?.items ?? []
  const total = guides.data?.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const foundInPage = pageItems.find((guide) => guide.id === selectedId)
  const detail = useAdminProductGuide(selectedId && !foundInPage ? selectedId : null)
  const selectedGuide = foundInPage ?? detail.data?.data ?? null

  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Field data-invalid={!!errors[name]}>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            {selectedId && (
              <div className='flex items-center gap-1'>
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  onClick={() => setShowPreview((open) => !open)}
                >
                  {showPreview ? <EyeOff className='size-4' /> : <Eye className='size-4' />}
                  {showPreview ? 'Hide preview' : 'Preview'}
                </Button>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon-sm'
                  aria-label={`Clear ${label.toLowerCase()}`}
                  onClick={() => {
                    setValue(name, '', { shouldDirty: true, shouldValidate: true })
                    setShowPreview(false)
                  }}
                >
                  <X className='size-4' />
                </Button>
              </div>
            )}
          </div>

          <Select
            value={field.value || '__none__'}
            disabled={guides.isLoading || Boolean(guides.error)}
            onValueChange={(value) => {
              field.onChange(value === '__none__' ? '' : value)
              if (value === '__none__') setShowPreview(false)
            }}
          >
            <SelectTrigger id={name} ref={field.ref} size='lg' className='w-full rounded-md' aria-invalid={!!errors[name]}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value='__none__'>{placeholder}</SelectItem>
                {selectedGuide && !foundInPage && (
                  <SelectItem value={selectedGuide.id}>
                    {selectedGuide.title}{selectedGuide.is_active ? '' : ' (inactive)'}
                  </SelectItem>
                )}
                {pageItems.map((guide) => (
                  <SelectItem key={guide.id} value={guide.id} disabled={!guide.is_active}>
                    {guide.title}{guide.is_active ? '' : ' (inactive)'}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {guides.isLoading && !guides.data && (
            <p className='text-xs text-gray-500'>Loading guides…</p>
          )}
          {!guides.isLoading && !guides.error && pageItems.length === 0 && (
            <p className='text-xs text-gray-600'>No {kind === 'care' ? 'care' : 'size'} guides have been created yet.</p>
          )}
          {guides.error && (
            <ApiFeedback
              error
              message={guides.error.message}
              onRetry={() => { void guides.mutate().catch(() => undefined) }}
              isRetrying={guides.isValidating}
            />
          )}
          {detail.error && (
            <ApiFeedback error message={detail.error.message} onRetry={() => void detail.mutate()} />
          )}
          {selectedGuide && !selectedGuide.is_active && (
            <p className='text-xs text-amber-700'>This guide is inactive and will not appear on the storefront until activated.</p>
          )}
          {totalPages > 1 && (
            <div className='flex items-center justify-between gap-2 text-xs text-gray-600'>
              <span>Page {page} of {totalPages}</span>
              <div className='flex gap-2'>
                <Button type='button' variant='outline' size='sm' disabled={page === 1 || guides.isValidating} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button type='button' variant='outline' size='sm' disabled={page >= totalPages || guides.isValidating} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
          {showPreview && selectedGuide && (
            <div className='flex flex-col gap-2 rounded-md border border-border bg-gray-50 p-4'>
              <h3 className='text-sm font-medium text-foreground'>{selectedGuide.title}</h3>
              <MarkdownContent content={selectedGuide.content_markdown} />
            </div>
          )}
          <FieldError>{errors[name]?.message}</FieldError>
        </Field>
      )}
    />
  )
}
