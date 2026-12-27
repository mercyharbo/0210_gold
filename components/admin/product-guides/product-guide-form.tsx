'use client'

import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { guideKinds, guideLabels, isGuideKind } from '@/lib/products/admin-guides'
import { ApiError } from '@/lib/api/client'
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
  kind: z.enum(guideKinds),
  content_markdown: z.string().trim().min(1, 'Enter guide content.').max(20000),
  is_active: z.boolean(),
})
export type GuideFormValues = z.infer<typeof guideSchema>

export function ProductGuideForm({ open, guide, onOpenChange, onSubmit, loading, disabled }: {
  open: boolean
  guide: CatalogGuide | null
  onOpenChange: (open: boolean) => void
  onSubmit: (values: GuideFormValues) => Promise<void>
  loading: boolean
  disabled: boolean
}) {
  const form = useForm<GuideFormValues>({
    resolver: zodResolver(guideSchema),
    defaultValues: guide ? {
      title: guide.title,
      kind: guide.kind,
      content_markdown: guide.content_markdown,
      is_active: guide.is_active,
    } : { title: '', kind: 'care', content_markdown: '', is_active: false },
  })

  const [tab, setTab] = useState('write')
  const busy = loading || form.formState.isSubmitting

  async function submit(values: GuideFormValues) {
    if (disabled || loading) return
    try {
      await onSubmit(values)
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors) {
        let focus = true
        for (const name of ['title', 'kind', 'content_markdown', 'is_active'] as const) {
          const messages = failure.fieldErrors[name]
          if (!messages?.length) continue
          if (name === 'content_markdown') setTab('write')
          form.setError(name, { message: messages.join(' ') }, { shouldFocus: focus })
          focus = false
        }
      }
    }
  }

  const content = useWatch({ control: form.control, name: 'content_markdown' })
  const kind = useWatch({ control: form.control, name: 'kind' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  return (
    <Sheet open={open} onOpenChange={(value) => !busy && onOpenChange(value)}>
      <SheetContent side='right' className='w-full gap-0 sm:max-w-xl'>
        <SheetHeader className='border-b border-border p-6'><SheetTitle>{guide ? 'Edit guide' : 'Add guide'}</SheetTitle></SheetHeader>
        <form onSubmit={form.handleSubmit(submit, (errors) => { if (errors.content_markdown) setTab('write') })} className='flex min-h-0 flex-1 flex-col'>
          <FieldGroup className='min-h-0 min-w-0 flex-1 gap-5 overflow-y-auto p-6'>
            {guide && (
              <p className='text-sm text-gray-700'>Changes to this guide apply to every product linked to it.</p>
            )}
            <Field data-invalid={!!form.formState.errors.title}>
              <FieldLabel htmlFor='guide-title'>Guide title</FieldLabel>
              <Input
                id='guide-title'
                className='h-10'
                maxLength={150}
                disabled={busy}
                aria-invalid={!!form.formState.errors.title}
                {...form.register('title')}
              />
              <FieldError>{form.formState.errors.title?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor='guide-kind'>Guide type</FieldLabel>
              <Select
                value={kind}
                disabled={!!guide || busy}
                onValueChange={(value) => {
                  if (isGuideKind(value)) form.setValue('kind', value, { shouldDirty: true })
                }}
              >
                <SelectTrigger size='md' id='guide-kind' className='h-10 w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {guideKinds.map((option) => (
                    <SelectItem key={option} value={option}>{guideLabels[option]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {kind === 'authenticity' && (
                <p className='text-xs text-gray-600'>
                  Include only guidance that applies to every linked product. Enter verified facts about each piece on its product page.
                </p>
              )}
              <FieldError>{form.formState.errors.kind?.message}</FieldError>
            </Field>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList aria-label='Guide content' className='h-10 group-data-horizontal/tabs:h-10'>
                <TabsTrigger value='write'>Write</TabsTrigger>
                <TabsTrigger value='preview'>Preview</TabsTrigger>
              </TabsList>
              <TabsContent value='write' forceMount className='pt-4 data-[state=inactive]:hidden'>
                <Field data-invalid={!!form.formState.errors.content_markdown}>
                  <FieldLabel htmlFor='guide-content'>Content</FieldLabel>
                  <Textarea
                    id='guide-content'
                    maxLength={20000}
                    disabled={busy}
                    className='min-h-64'
                    aria-invalid={!!form.formState.errors.content_markdown}
                    {...form.register('content_markdown')}
                  />
                  <div className='flex items-center justify-between gap-2 text-xs text-gray-500'>
                    <FieldError>{form.formState.errors.content_markdown?.message}</FieldError>
                    <span>{content.length}/20,000</span>
                  </div>
                </Field>
              </TabsContent>
              <TabsContent value='preview' className='pt-4'><ProductGuidePreview markdown={content} /></TabsContent>
            </Tabs>
            <Field orientation='horizontal' className='min-h-10 justify-between gap-4'>
              <FieldLabel htmlFor='guide-active'>Active</FieldLabel>
              <Switch
                id='guide-active'
                checked={isActive}
                disabled={busy}
                onCheckedChange={(checked) => form.setValue('is_active', checked, { shouldDirty: true })}
              />
            </Field>
          </FieldGroup>
          <SheetFooter className='border-t border-border p-6'>
            <Button
              type='button'
              className='h-10'
              variant='outline'
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type='submit' className='h-10' disabled={disabled || busy}>
              {loading ? 'Saving...' : 'Save guide'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
