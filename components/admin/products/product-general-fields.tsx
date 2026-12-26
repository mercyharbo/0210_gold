'use client'

import { useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { createSlug } from '@/lib/slug'
import type { CatalogCategory } from '@/types/catalog'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput, ProductSelect } from './product-input'

export function ProductGeneralFields({
  categories,
  autoSlug,
  savedSku,
}: {
  categories: CatalogCategory[]
  autoSlug: boolean
  savedSku?: string | null
}) {
  const { control, register, getValues, setValue, formState: { errors, isSubmitted } } = useFormContext<ProductFormValues>()
  const nameField = register('name')
  const selectedCategoryId = useWatch({ control, name: 'category_id' })
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId)
  const categorySkuCode = typeof selectedCategory?.sku_code === 'string' ? selectedCategory.sku_code.trim() : ''

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>General information</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor='name'>Product name</FieldLabel>
            <Input
              id='name'
              className='h-11 rounded-md'
              {...nameField}
              aria-invalid={!!errors.name}
              onChange={(event) => {
                const slug = getValues('slug')
                if (autoSlug && (!slug || slug === createSlug(getValues('name')))) {
                  setValue('slug', createSlug(event.target.value), { shouldDirty: true, shouldValidate: isSubmitted })
                }
                void nameField.onChange(event)
              }}
            />
            <FieldError>{errors.name?.message}</FieldError>
          </Field>

          <div className='grid gap-5 sm:grid-cols-2'>
            <ProductInput name='slug' label='URL slug' />
            <ProductSelect
              name='category_id'
              label='Category'
              placeholder='Choose a category'
              options={categories.map((category) => ({
                value: category.id,
                label: `${category.name}${category.is_active === false ? ' (inactive)' : ''}`,
              }))}
            />
          </div>

          <div className='flex flex-col gap-1 rounded-md border border-border bg-gray-50 px-4 py-3 text-xs'>
            <span className='font-medium text-foreground'>Product SKU</span>
            {savedSku ? (
              <span className='select-all font-mono text-gray-700'>{savedSku}</span>
            ) : (
              <span className='text-gray-600'>Automatically generated when this product is saved.</span>
            )}
            {!savedSku && selectedCategory && (
              <span className='text-gray-600'>
                {categorySkuCode
                  ? `SKU prefix: 0210-${categorySkuCode}`
                  : 'This category does not have a SKU code configured yet.'}
              </span>
            )}
          </div>

          <Field data-invalid={!!errors.description}>
            <FieldLabel htmlFor='description'>Description</FieldLabel>
            <Textarea
              id='description'
              {...register('description')}
              className='min-h-28 rounded-md'
              aria-invalid={!!errors.description}
            />
            <p className='text-xs text-gray-600'>Customers see this summary when the short description is empty.</p>
            <FieldError>{errors.description?.message}</FieldError>
          </Field>

          {!categories.length && <p className='text-sm'>Create a category before saving a product.</p>}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
