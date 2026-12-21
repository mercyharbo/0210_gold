'use client'

import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminProductGuides } from '@/hooks/use-admin-endpoint'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput } from './product-input'
import { ProductGuidePreview } from '../product-guides/product-guide-preview'

export function ProductContentFields() {
  const { control, register, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'key_highlights' as never })
  const care = useAdminProductGuides('kind=care&page=1&page_size=100')
  const sizing = useAdminProductGuides('kind=sizing&page=1&page_size=100')
  const careId = useWatch({ control, name: 'care_guide_id' })
  const sizeId = useWatch({ control, name: 'size_guide_id' })
  const selectedCare = care.data?.data?.items.find((guide) => guide.id === careId)
  const selectedSize = sizing.data?.data?.items.find((guide) => guide.id === sizeId)

  return (
    <div className='flex flex-col gap-6'>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Descriptions and highlights</CardTitle></CardHeader>
        <CardContent><FieldGroup className='gap-5'>
          <Field><FieldLabel htmlFor='short-description'>Short description</FieldLabel><Textarea id='short-description' maxLength={500} {...register('short_description')} /><p className='text-xs text-gray-500'>Plain text, up to 500 characters.</p></Field>
          <Field><FieldLabel htmlFor='extended-description'>Extended description</FieldLabel><Textarea id='extended-description' maxLength={30000} className='min-h-40' {...register('extended_description_markdown')} /><p className='text-xs text-gray-500'>Markdown is supported. Raw HTML and unsafe links are not rendered.</p></Field>
          <div className='flex flex-col gap-3'>
            <FieldLabel>Key highlights</FieldLabel>
            {fields.map((field, index) => (
              <div key={field.id} className='flex items-center gap-2'>
                <Input aria-label={`Highlight ${index + 1}`} maxLength={300} {...register(`key_highlights.${index}` as never)} />
                <Button type='button' variant='ghost' size='icon' aria-label={`Remove highlight ${index + 1}`} onClick={() => remove(index)}><Trash2 className='size-4' /></Button>
              </div>
            ))}
            {fields.length < 20 && <Button type='button' variant='outline' onClick={() => append('' as never)}><Plus className='size-4' />Add highlight</Button>}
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
          <GuideSelect label='Care guide' guides={care.data?.data?.items ?? []} value={careId ?? '__none'} onChange={(value) => setValue('care_guide_id', value === '__none' ? null : value)} />
          {selectedCare && <ProductGuidePreview markdown={selectedCare.content_markdown} />}
          <GuideSelect label='Sizing guide' guides={sizing.data?.data?.items ?? []} value={sizeId ?? '__none'} onChange={(value) => setValue('size_guide_id', value === '__none' ? null : value)} />
          {selectedSize && <ProductGuidePreview markdown={selectedSize.content_markdown} />}
        </FieldGroup></CardContent>
      </Card>
      <Card className='gap-5 rounded-lg shadow-none'>
        <CardHeader className='border-b border-border pb-4'><CardTitle>Authenticity information</CardTitle></CardHeader>
        <CardContent><Field><Textarea maxLength={5000} {...register('authenticity_information')} /><FieldError>{errors.authenticity_information?.message}</FieldError></Field></CardContent>
      </Card>
    </div>
  )
}

function GuideSelect({ label, guides, value, onChange }: { label: string; guides: { id: string; title: string }[]; value: string; onChange: (value: string) => void }) {
  return (
    <Field><FieldLabel>{label}</FieldLabel><Select value={value} onValueChange={onChange}><SelectTrigger><SelectValue placeholder={`Choose ${label.toLowerCase()}`} /></SelectTrigger><SelectContent><SelectItem value='__none'>None</SelectItem>{guides.map((guide) => <SelectItem key={guide.id} value={guide.id}>{guide.title}</SelectItem>)}</SelectContent></Select></Field>
  )
}
