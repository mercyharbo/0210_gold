'use client'

import { useRef, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import {
  preferencesFormSchema,
  type PreferencesFormValues,
} from '@/lib/validations/account-preferences'
import { useToast } from '@/stores/hooks/use-toast'
import type { PreferencesBody } from '@/types/account'
import type { CatalogCategory } from '@/types/catalog'
import { PreferenceCategoryOption } from './preference-category-option'

interface ProfilePreferencesFormProps {
  categories: CatalogCategory[]
  savedIds: string[]
  onSaved: (response: ApiResponse<PreferencesBody>) => Promise<void> | void
  onCategoriesOutdated: () => void
  readUnavailable?: boolean
}

const reviewMessage = 'Some selected collections are no longer available. Review them before saving.'

export function ProfilePreferencesForm({
  categories,
  savedIds,
  onSaved,
  onCategoriesOutdated,
  readUnavailable = false,
}: ProfilePreferencesFormProps) {
  const groupRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()
  const { execute, loading } = useApiRequest<PreferencesBody, PreferencesBody>()

  // Initialized once per mount: background refreshes never overwrite edits.
  const form = useForm<PreferencesFormValues>({
    resolver: zodResolver(preferencesFormSchema),
    defaultValues: { categoryIds: savedIds },
    shouldFocusError: false,
  })

  const selectedIds = useWatch({ control: form.control, name: 'categoryIds' })
  const { isDirty, isSubmitting, errors } = form.formState
  const errorMessage = errors.categoryIds?.message ?? errors.categoryIds?.root?.message

  const activeIds = new Set(categories.map((category) => category.id))
  const unavailableIds = selectedIds.filter((id) => !activeIds.has(id))

  function setSelection(categoryIds: string[]) {
    form.setValue('categoryIds', categoryIds, { shouldDirty: true })
    form.clearErrors('categoryIds')
  }

  function toggleCategory(categoryId: string, checked: boolean) {
    setSelection(
      checked
        ? [...selectedIds, categoryId]
        : selectedIds.filter((id) => id !== categoryId),
    )
  }

  function showSelectionError(message: string) {
    form.setError('categoryIds', { message })
    // Focus after submission finishes and the fieldset is enabled again.
    setTimeout(() => {
      groupRef.current?.querySelector<HTMLElement>('[role="checkbox"]')?.focus()
    }, 0)
  }

  async function onSubmit(values: PreferencesFormValues) {
    if (values.categoryIds.some((id) => !activeIds.has(id))) {
      showSelectionError(reviewMessage)
      return
    }

    let response: ApiResponse<PreferencesBody>

    try {
      response = await execute('put', '/account/category-preferences', {
        category_ids: values.categoryIds,
      })

      toast(response.message || 'Shopping preferences saved.', 'success')
      form.reset({ categoryIds: response.data?.category_ids ?? values.categoryIds })
    } catch (failure: unknown) {
      if (!(failure instanceof ApiError)) {
        toast('Unable to save your preferences. Try again.', 'failure')
        return
      }

      const fieldMessage = Object.entries(failure.fieldErrors ?? {}).find(
        ([name]) => name === 'category_ids' || name.startsWith('category_ids.'),
      )?.[1]?.[0]

      if (failure.code === 'INVALID_CATEGORY') {
        onCategoriesOutdated()
        showSelectionError(fieldMessage ?? reviewMessage)
      } else if (fieldMessage) {
        showSelectionError(fieldMessage)
      }

      toast(failure.message, 'failure')
      return
    }

    // Refresh feedback is handled separately from a failed PUT.
    void onSaved(response)
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    if (loading || isSubmitting || readUnavailable) {
      event.preventDefault()
      return
    }
    return form.handleSubmit(onSubmit, (invalid) => {
      showSelectionError(invalid.categoryIds?.message ?? 'Check your selection.')
    })(event)
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className='flex flex-col gap-6'
    >
      <fieldset
        disabled={loading || isSubmitting}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? 'preferences-error' : undefined}
        className='flex flex-col gap-3'
      >
        <legend className='sr-only'>Jewellery collections</legend>

        {categories.length === 0 && (
          <p className='border border-gray-200 p-6 text-sm'>
            No collections are available to choose yet.
          </p>
        )}

        <div ref={groupRef} className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          {categories.map((category) => (
            <PreferenceCategoryOption
              key={category.id}
              category={category}
              checked={selectedIds.includes(category.id)}
              onCheckedChange={(checked) => toggleCategory(category.id, checked)}
            />
          ))}
        </div>

        {errorMessage && (
          <p id='preferences-error' role='alert' className='text-sm text-destructive'>
            {errorMessage}
          </p>
        )}
      </fieldset>

      {unavailableIds.length > 0 && (
        <div role='status' className='flex flex-col items-start gap-3 border border-gray-200 p-4'>
          <p className='text-sm'>
            {unavailableIds.length === 1
              ? '1 selected collection is no longer available.'
              : `${unavailableIds.length} selected collections are no longer available.`}
          </p>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={loading}
            onClick={() => setSelection(selectedIds.filter((id) => activeIds.has(id)))}
          >
            Remove unavailable collections
          </Button>
        </div>
      )}

      <Button type='submit' disabled={loading || isSubmitting || readUnavailable || !isDirty} className='self-start'>
        {loading || isSubmitting ? 'Saving...' : 'Save preferences'}
      </Button>
    </form>
  )
}
