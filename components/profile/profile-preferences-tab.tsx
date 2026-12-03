'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useAccountPreferences } from '@/hooks/use-account-endpoint'
import type { CatalogCategory } from '@/types/catalog'
import { useForm, useWatch } from 'react-hook-form'

interface ProfilePreferencesTabProps {
  categories?: CatalogCategory[]
}

interface PreferencesFormValues {
  categoryIds: string[]
}

export function ProfilePreferencesTab({
  categories = [],
}: ProfilePreferencesTabProps) {
  const {
    data: preferencesData,
    isLoading: isPreferencesLoading,
    error: preferencesError,
    isValidating: isPreferencesValidating,
    mutate: refreshPreferences,
  } = useAccountPreferences()

  const form = useForm<PreferencesFormValues>({
    defaultValues: {
      categoryIds: [],
    },
  })

  const selectedIds = useWatch({
    control: form.control,
    name: 'categoryIds',
  })

  function toggleCategory(categoryId: string, checked: boolean) {
    const nextIds = checked
      ? [...selectedIds, categoryId]
      : selectedIds.filter((id) => id !== categoryId)

    form.setValue('categoryIds', nextIds, { shouldDirty: true })
  }

  return (
    <section
      aria-labelledby='preferences-heading'
      className='flex max-w-3xl flex-col gap-6'
    >
      <div className='flex flex-col gap-2'>
        <h2 id='preferences-heading' className='account-section-title'>
          Shopping preferences
        </h2>
        <p className='text-sm text-gray-600'>
          Choose the jewellery collections you’re interested in.
        </p>
      </div>

      {isPreferencesLoading && !preferencesError && (
        <p role='status' className='text-sm text-gray-600'>
          Loading preferences...
        </p>
      )}

      {preferencesError && (
        <ApiFeedback
          error
          message={preferencesError.message}
          onRetry={() => void refreshPreferences()}
          isRetrying={isPreferencesValidating}
        />
      )}

      {preferencesData && (
        <form
          onSubmit={form.handleSubmit(() => {})}
          className='flex flex-col gap-6'
        >
          {categories.length > 0 ? (
            <fieldset className='flex flex-col gap-3'>
              <legend className='sr-only'>Jewellery collections</legend>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                {categories.map((category) => {
                  const isSelected = selectedIds.includes(category.id)
                  const checkboxId = `preference-category-${category.id}`

                  return (
                    <label
                      key={category.id}
                      htmlFor={checkboxId}
                      className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors ${
                        isSelected
                          ? 'border-black bg-gray-50'
                          : 'border-gray-200 bg-white hover:border-gray-400'
                      }`}
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          toggleCategory(category.id, checked === true)
                        }
                        className='rounded-none border-gray-400 data-[state=checked]:border-black data-[state=checked]:bg-black data-[state=checked]:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e10600]'
                      />
                      <span className='flex flex-col gap-1'>
                        <span className='text-sm font-medium text-black'>
                          {category.name}
                        </span>
                        {category.description && (
                          <span className='text-xs text-gray-600'>
                            {category.description}
                          </span>
                        )}
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ) : (
            <div className='border border-gray-200 bg-white p-6 sm:p-8'>
              <p className='text-sm text-gray-600'>
                No collections are available to choose yet.
              </p>
            </div>
          )}

          <div className='flex flex-col items-start gap-3'>
            <Button type='submit' disabled>
              Save preferences
            </Button>
            <p className='text-xs text-gray-600'>
              Saving preferences is currently unavailable while account services
              are being connected.
            </p>
          </div>
        </form>
      )}
    </section>
  )
}
