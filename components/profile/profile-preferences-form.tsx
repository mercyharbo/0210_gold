'use client'

import { useRef, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'

import { PreferenceSelection } from './preference-selection'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import {
  accountPreferencesSchema,
  samePreferences,
  preferencesFormSchema,
  type PreferencesFormValues,
} from '@/lib/validations/account-preferences'
import { useToast } from '@/stores/hooks/use-toast'
import type { PreferencesBody } from '@/types/account'
import type { CatalogCategory } from '@/types/catalog'
import { ProfileFormActions } from './profile-form-actions'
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

  // Sync refreshed selections while preserving changes still being edited.
  const form = useForm<PreferencesFormValues>({
    resolver: zodResolver(preferencesFormSchema),
    defaultValues: { categoryIds: savedIds },
    values: { categoryIds: savedIds },
    resetOptions: { keepDirtyValues: true },
    shouldFocusError: false,
  })

  const selectedIds = useWatch({ control: form.control, name: 'categoryIds' })
  const { isSubmitting, errors } = form.formState
  const changed = !samePreferences(selectedIds, savedIds)
  const busy = loading || isSubmitting
  const errorMessage = errors.categoryIds?.message ?? errors.categoryIds?.root?.message

  const activeIds = new Set(categories.map((category) => category.id))
  const unavailableIds = selectedIds.filter((id) => !activeIds.has(id))

  function setSelection(categoryIds: string[]) {
    form.setValue('categoryIds', categoryIds, { shouldDirty: true })
    form.clearErrors('categoryIds')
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

      const parsed = accountPreferencesSchema.safeParse(response.data)
      if (!response.success || !parsed.success || !samePreferences(parsed.data.category_ids, values.categoryIds)) {
        toast('We couldn’t confirm your selection. Refresh your preferences before trying again.', 'failure')
        return
      }

      toast(response.message || 'Shopping preferences saved.', 'success')
      form.reset({ categoryIds: parsed.data.category_ids })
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
    await onSaved(response)
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    if (busy || readUnavailable || !changed) {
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
        disabled={busy}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? 'preferences-error' : undefined}
        className='flex flex-col gap-3'
      >
        <legend className='sr-only'>Jewellery collections</legend>

        {categories.length > 0 && (
          <PreferenceSelection
            count={selectedIds.length}
            busy={busy}
            onClear={() => setSelection([])}
          />
        )}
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
              onCheckedChange={(checked) => {
                setSelection(checked ? [...selectedIds, category.id] : selectedIds.filter((id) => id !== category.id))
              }}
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
        <PreferenceSelection
          count={unavailableIds.length}
          busy={busy}
          unavailable
          onClear={() => setSelection(selectedIds.filter((id) => activeIds.has(id)))}
        />
      )}

      <ProfileFormActions
        label='Save preferences'
        changed={changed}
        busy={busy}
        readUnavailable={readUnavailable}
        onDiscard={() => form.reset({ categoryIds: savedIds })}
      />
    </form>
  )
}
