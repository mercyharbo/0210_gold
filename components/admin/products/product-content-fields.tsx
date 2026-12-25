'use client'

import { useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminProductGuide, useAdminProductGuides } from '@/hooks/use-admin-endpoint'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput } from './product-input'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { ProductGuidePreview } from '../product-guides/product-guide-preview'

export function ProductContentFields() {
  const { control, register, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const highlights = useWatch({ control, name: 'key_highlights' })
  const care = useAdminProductGuides('kind=care&page=1&page_size=100')
  const sizing = useAdminProductGuides('kind=sizing&page=1&page_size=100')
  const careId = useWatch({ control, name: 'care_guide_id' })
  const sizeId = useWatch({ control, name: 'size_guide_id' })
  const careMatch = care.data?.data?.items.find((guide) => guide.id === careId)
  const sizeMatch = sizing.data?.data?.items.find((guide) => guide.id === sizeId)
  const savedCare = useAdminProductGuide(careId && !careMatch ? careId : null)
  const savedSize = useAdminProductGuide(sizeId && !sizeMatch ? sizeId : null)
  const selectedCare = careMatch ?? (savedCare.error ? undefined : savedCare.data?.data)
  const selectedSize = sizeMatch ?? (savedSize.error ? undefined : savedSize.data?.data)

  return (
    <div className='flex flex-col gap-6'>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Descriptions and highlights</CardTitle></CardHeader>
        <CardContent><FieldGroup className='gap-5'>
          <Field><FieldLabel htmlFor='short-description'>Short description</FieldLabel><Textarea id='short-description' maxLength={500} {...register('short_description')} /><p className='text-xs text-gray-500'>Plain text, up to 500 characters.</p></Field>
          <Field><FieldLabel htmlFor='extended-description'>Extended description</FieldLabel><Textarea id='extended-description' maxLength={30000} className='min-h-40' {...register('extended_description_markdown')} /><p className='text-xs text-gray-500'>Markdown is supported. Raw HTML and unsafe links are not rendered.</p></Field>
          <div className='flex flex-col gap-3'>
            <FieldLabel>Key highlights</FieldLabel>
            {highlights.map((highlight, index) => (
              <div key={index} className='flex items-center gap-2'>
                <Field data-invalid={!!errors.key_highlights?.[index]}>
                  <Input aria-label={`Highlight ${index + 1}`} maxLength={300} value={highlight}
                    aria-invalid={!!errors.key_highlights?.[index]}
                    onChange={(event) => setValue(`key_highlights.${index}`, event.target.value, { shouldDirty: true })} />
                  <FieldError>{errors.key_highlights?.[index]?.message}</FieldError>
                </Field>
                <Button type='button' variant='ghost' size='icon' aria-label={`Remove highlight ${index + 1}`} onClick={() => setValue('key_highlights', highlights.filter((_, itemIndex) => itemIndex !== index), { shouldDirty: true })}><Trash2 className='size-4' /></Button>
              </div>
            ))}
            {highlights.length < 20 && <Button type='button' variant='outline' onClick={() => setValue('key_highlights', [...highlights, ''], { shouldDirty: true })}><Plus className='size-4' />Add highlight</Button>}
          </div>
        </FieldGroup></CardContent>
      </Card>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Specifications</CardTitle></CardHeader>
        <CardContent><FieldGroup className='gap-5'>
          <ProductInput name='material' label='Material' />
          <div className='grid gap-5 sm:grid-cols-3'>
            <ProductInput name='length_mm' label='Length (mm)' />
            <ProductInput name='width_mm' label='Width (mm)' />
            <ProductInput name='height_mm' label='Height (mm)' />
          </div>
          <p className='text-xs text-gray-500'>Leave dimensions blank when they do not apply.</p>
        </FieldGroup></CardContent>
      </Card>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Care and sizing guides</CardTitle></CardHeader>
        <CardContent><FieldGroup className='gap-5'>
          {care.error && <ApiFeedback error message={care.error.message} onRetry={() => void care.mutate().catch(() => undefined)} isRetrying={care.isValidating} />}
          <GuideSelect label='Care guide' guides={care.data?.data?.items ?? []} value={careId ?? '__none'} onChange={(value) => setValue('care_guide_id', value === '__none' ? null : value)} />
          {(care.data?.data?.total ?? 0) > 100 && <p className='text-xs'>Showing the first 100 care guides.</p>}
          {selectedCare && <ProductGuidePreview markdown={selectedCare.content_markdown} />}
          {sizing.error && <ApiFeedback error message={sizing.error.message} onRetry={() => void sizing.mutate().catch(() => undefined)} isRetrying={sizing.isValidating} />}
          <GuideSelect label='Sizing guide' guides={sizing.data?.data?.items ?? []} value={sizeId ?? '__none'} onChange={(value) => setValue('size_guide_id', value === '__none' ? null : value)} />
          {(sizing.data?.data?.total ?? 0) > 100 && <p className='text-xs'>Showing the first 100 sizing guides.</p>}
          {selectedSize && <ProductGuidePreview markdown={selectedSize.content_markdown} />}
        </FieldGroup></CardContent>
      </Card>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Authenticity information</CardTitle></CardHeader>
        <CardContent><Field><FieldLabel htmlFor='authenticity-information'>Authenticity information</FieldLabel><Textarea id='authenticity-information' maxLength={5000} {...register('authenticity_information')} /><FieldError>{errors.authenticity_information?.message}</FieldError></Field></CardContent>
      </Card>
    </div>
  )
}

function GuideSelect({ label, guides, value, onChange }: { label: string; guides: { id: string; title: string }[]; value: string; onChange: (value: string) => void }) {
  return (
    <Field><FieldLabel htmlFor={label === 'Care guide' ? 'care-guide' : 'sizing-guide'}>{label}</FieldLabel><Select value={value} onValueChange={onChange}><SelectTrigger id={label === 'Care guide' ? 'care-guide' : 'sizing-guide'}><SelectValue placeholder={`Choose ${label.toLowerCase()}`} /></SelectTrigger><SelectContent><SelectItem value='__none'>None</SelectItem>{guides.map((guide) => <SelectItem key={guide.id} value={guide.id}>{guide.title}</SelectItem>)}</SelectContent></Select></Field>
  )
}
