'use client'

import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { CatalogGuide } from '@/types/catalog'
import { ProductGuidePreview } from './product-guide-preview'

const guideSchema = z.object({
  title: z.string().trim().min(1, 'Enter a guide title.').max(150),
  kind: z.enum(['care', 'sizing']),
  content_markdown: z.string().trim().min(1, 'Enter guide content.').max(20000),
  is_active: z.boolean(),
})
export type GuideFormValues = z.infer<typeof guideSchema>

export function ProductGuideForm({ open, guide, onOpenChange, onSubmit, loading }: {
  open: boolean
  guide: CatalogGuide | null
  onOpenChange: (open: boolean) => void
  onSubmit: (values: GuideFormValues) => Promise<void>
  loading: boolean
}) {
  const form = useForm<GuideFormValues>({
    resolver: zodResolver(guideSchema),
    defaultValues: { title: '', kind: 'care', content_markdown: '', is_active: false },
  })
  useEffect(() => {
    if (!open) return
    form.reset(guide ? {
      title: guide.title,
      kind: guide.kind,
      content_markdown: guide.content_markdown,
      is_active: guide.is_active,
    } : { title: '', kind: 'care', content_markdown: '', is_active: false })
  }, [open, guide, form])
  const content = useWatch({ control: form.control, name: 'content_markdown' })
  const kind = useWatch({ control: form.control, name: 'kind' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  return (
    <Sheet open={open} onOpenChange={(value) => !loading && onOpenChange(value)}>
      <SheetContent side='right' className='w-full gap-0 sm:max-w-xl'>
        <SheetHeader className='border-b border-border p-6'><SheetTitle>{guide ? 'Edit guide' : 'Add guide'}</SheetTitle></SheetHeader>
        <form onSubmit={form.handleSubmit((values) => void onSubmit(values))} className='flex min-h-0 flex-1 flex-col'>
          <FieldGroup className='min-h-0 flex-1 gap-5 overflow-y-auto p-6'>
            <Field data-invalid={!!form.formState.errors.title}>
              <FieldLabel htmlFor='guide-title'>Guide title</FieldLabel>
              <Input id='guide-title' maxLength={150} {...form.register('title')} />
              <FieldError>{form.formState.errors.title?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor='guide-kind'>Guide type</FieldLabel>
              <Select value={kind} disabled={!!guide} onValueChange={(value) => form.setValue('kind', value as 'care' | 'sizing')}>
                <SelectTrigger id='guide-kind'><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value='care'>Care</SelectItem>
                  <SelectItem value='sizing'>Sizing</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Tabs defaultValue='write'>
              <TabsList>
                <TabsTrigger value='write'>Write</TabsTrigger>
                <TabsTrigger value='preview'>Preview</TabsTrigger>
                </TabsList>
              <TabsContent value='write' className='pt-4'>
                <Field data-invalid={!!form.formState.errors.content_markdown}>
                  <FieldLabel htmlFor='guide-content'>Content</FieldLabel>
                  <Textarea id='guide-content' maxLength={20000} className='min-h-64' {...form.register('content_markdown')} />
                  <div className='flex items-center justify-between text-xs text-gray-500'><FieldError>{form.formState.errors.content_markdown?.message}</FieldError><span>{content.length}/20,000</span></div>
                </Field>
              </TabsContent>
              <TabsContent value='preview' className='pt-4'><ProductGuidePreview markdown={content} /></TabsContent>
            </Tabs>
            <Field className='flex-row items-center justify-between w-12'>
              <FieldLabel htmlFor='guide-active'>Active</FieldLabel>
              <Switch id='guide-active' checked={isActive} onCheckedChange={(checked) => form.setValue('is_active', checked)} />
            </Field>
          </FieldGroup>
          <SheetFooter className='border-t border-border p-6'>
            <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
            <Button type='submit' disabled={loading}>{loading ? 'Saving...' : 'Save guide'}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
