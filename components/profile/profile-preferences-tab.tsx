'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'
import {
  useAccountPreferences,
  useAccountProfile,
} from '@/hooks/use-account-endpoint'
import { useCatalogCategories } from '@/hooks/use-catalog-endpoint'
import type { PreferencesBody } from '@/types/account'
import type { ApiResponse } from '@/lib/api/types'
import { PreferencesLoading } from './profile-loading'
import { ProfilePreferencesForm } from './profile-preferences-form'

export function ProfilePreferencesTab() {
  const { data: profileData } = useAccountProfile()
  const categoriesRead = useCatalogCategories()
  const preferencesRead = useAccountPreferences()

  const categories = categoriesRead.data?.data
  const savedIds = preferencesRead.data?.data?.category_ids
  const isInitialLoading =
    (categoriesRead.isLoading && !categories) ||
    (preferencesRead.isLoading && !savedIds)

  // Store the confirmed save, then refresh it. A failed refresh keeps the
  // saved data and surfaces through the read error below; the PUT never repeats.
  function handleSaved(response: ApiResponse<PreferencesBody>) {
    void preferencesRead.mutate(response, { revalidate: true })
  }

  if (isInitialLoading) {
    return <PreferencesLoading />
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
        <p className='text-sm'>
          Choose the jewellery collections you’re interested in.
        </p>
      </div>

      {categoriesRead.error && (
        <ApiFeedback
          error
          message={categoriesRead.error.message}
          onRetry={() => void categoriesRead.mutate()}
          isRetrying={categoriesRead.isValidating}
        />
      )}

      {preferencesRead.error && (
        <ApiFeedback
          error
          message={preferencesRead.error.message}
          onRetry={() => void preferencesRead.mutate()}
          isRetrying={preferencesRead.isValidating}
        />
      )}

      {categories && savedIds && categories.length > 0 && (
        <ProfilePreferencesForm
          // Remount per account so one customer's edits never reach another.
          key={profileData?.data?.id ?? 'account'}
          categories={categories}
          savedIds={savedIds}
          onSaved={handleSaved}
          onCategoriesOutdated={() => void categoriesRead.mutate()}
        />
      )}

      {categories && savedIds && categories.length === 0 && (
        <div className='border border-gray-200 bg-background p-6 sm:p-8'>
          <p className='text-sm'>
            No collections are available to choose yet.
          </p>
        </div>
      )}
    </section>
  )
}
