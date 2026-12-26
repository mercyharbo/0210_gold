'use client'

import { useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { MarkdownContent } from '@/components/shared/markdown-content'
import type { ProductFormValues } from '@/lib/validations/admin-product'

const TOOLBAR_SNIPPETS = [
  { label: 'B', ariaLabel: 'Bold', insert: '**bold text**' },
  { label: 'I', ariaLabel: 'Italic', insert: '*italic text*' },
  { label: 'Heading', ariaLabel: 'Insert heading', insert: '\n## Heading\n' },
  { label: 'List', ariaLabel: 'Insert list item', insert: '\n- List item' },
  { label: 'Link', ariaLabel: 'Insert link', insert: '[link text](https://example.com)' },
] as const

export function ProductDescriptions() {
  const { control, register, setValue, getValues, formState: { errors } } = useFormContext<ProductFormValues>()
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const shortDescription = useWatch({ control, name: 'short_description' }) ?? ''
  const extendedMarkdown = useWatch({ control, name: 'extended_description_markdown' }) ?? ''
  const extendedField = register('extended_description_markdown')

  function insertSnippet(snippet: string) {
    const current = getValues('extended_description_markdown') ?? ''
    const element = textareaRef.current
    const start = element?.selectionStart ?? current.length
    const end = element?.selectionEnd ?? current.length
    const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`
    setValue('extended_description_markdown', next, { shouldDirty: true, shouldValidate: true })
    requestAnimationFrame(() => element?.focus())
  }

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Descriptions</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-6'>
          <Field data-invalid={!!errors.short_description}>
            <FieldLabel htmlFor='short_description'>Short description</FieldLabel>
            <Textarea
              id='short_description'
              maxLength={500}
              placeholder='Enter a brief introduction to this product...'
              {...register('short_description')}
              className='min-h-20 rounded-md'
              aria-invalid={!!errors.short_description}
            />
            <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600'>
              <span>A short introduction displayed near the product price.</span>
              <span className='tabular-nums'>{shortDescription.length} / 500</span>
            </div>
            <FieldError>{errors.short_description?.message}</FieldError>
          </Field>

          <Field data-invalid={!!errors.extended_description_markdown}>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <FieldLabel htmlFor='extended_description_markdown'>Extended description</FieldLabel>
              <div role='tablist' aria-label='Extended description mode' className='flex gap-1'>
                <Button
                  type='button'
                  role='tab'
                  size='sm'
                  variant={tab === 'write' ? 'default' : 'outline'}
                  aria-selected={tab === 'write'}
                  onClick={() => setTab('write')}
                >
                  Write
                </Button>
                <Button
                  type='button'
                  role='tab'
                  size='sm'
                  variant={tab === 'preview' ? 'default' : 'outline'}
                  aria-selected={tab === 'preview'}
                  onClick={() => setTab('preview')}
                >
                  Preview
                </Button>
              </div>
            </div>

            {tab === 'write' ? (
              <div className='flex flex-col gap-2'>
                <div className='flex flex-wrap gap-1.5'>
                  {TOOLBAR_SNIPPETS.map((snippet) => (
                    <Button
                      key={snippet.label}
                      type='button'
                      size='sm'
                      variant='outline'
                      aria-label={snippet.ariaLabel}
                      onClick={() => insertSnippet(snippet.insert)}
                      className='h-8 px-2.5 text-xs'
                    >
                      {snippet.label}
                    </Button>
                  ))}
                </div>
                <Textarea
                  id='extended_description_markdown'
                  maxLength={30000}
                  placeholder='Write detailed product information using Markdown...'
                  {...extendedField}
                  ref={(node) => {
                    extendedField.ref(node)
                    textareaRef.current = node
                  }}
                  className='min-h-40 rounded-md font-mono text-sm'
                  aria-invalid={!!errors.extended_description_markdown}
                />
              </div>
            ) : (
              <div className='min-h-40 rounded-md border border-border bg-gray-50 p-4'>
                {extendedMarkdown.trim() ? (
                  <MarkdownContent content={extendedMarkdown} />
                ) : (
                  <p className='text-sm text-gray-500'>Nothing to preview yet.</p>
                )}
              </div>
            )}

            <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600'>
              <span>Supports headings, bold, italics, lists, links and tables. Raw HTML is stripped on display.</span>
              <span className='tabular-nums'>{extendedMarkdown.length.toLocaleString()} / 30,000</span>
            </div>
            <FieldError>{errors.extended_description_markdown?.message}</FieldError>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
