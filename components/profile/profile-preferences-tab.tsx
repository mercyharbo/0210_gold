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
import { useToast } from '@/stores/hooks/use-toast'

export function ProfilePreferencesTab() {
  const profileRead = useAccountProfile()
  const { toast } = useToast()
  const categoriesRead = useCatalogCategories()
  const preferencesRead = useAccountPreferences()

  const categories = categoriesRead.data?.data
  const savedIds = preferencesRead.data?.data?.category_ids
  const accountId = profileRead.data?.data?.id
  const sessionRejected = [profileRead, preferencesRead].some(
    (read) => read.error?.status === 401 || read.error?.status === 403,
  )
  const isInitialLoading =
    (categoriesRead.isLoading && !categories) ||
    (preferencesRead.isLoading && !savedIds) ||
    (profileRead.isLoading && !accountId)

  // Store the confirmed save, then refresh it. A failed refresh keeps the
  // saved data and surfaces through the read error below; the PUT never repeats.
  async function handleSaved(response: ApiResponse<PreferencesBody>) {
    try {
      await preferencesRead.mutate(response, { revalidate: false })
      await preferencesRead.mutate()
    } catch {
      toast('Your preferences were saved, but could not be refreshed. Please retry loading them.', 'failure')
    }
  }

  async function refreshCategories() {
    try {
      await categoriesRead.mutate()
    } catch {
      // The category read displays its error and GET-only retry.
    }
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
          onRetry={() => void refreshCategories()}
          isRetrying={categoriesRead.isValidating}
        />
      )}

      {preferencesRead.error && (
        <ApiFeedback
          error
          message={preferencesRead.error.message}
          onRetry={() => void preferencesRead.mutate().catch(() => undefined)}
          isRetrying={preferencesRead.isValidating}
        />
      )}

      {profileRead.error && (
        <ApiFeedback
          error
          message={profileRead.error.message}
          onRetry={() => void profileRead.mutate().catch(() => undefined)}
          isRetrying={profileRead.isValidating}
        />
      )}

      {categories && savedIds && accountId && !sessionRejected && (
        <ProfilePreferencesForm
          // Remount per account so one customer's edits never reach another.
          key={accountId}
          categories={categories}
          savedIds={savedIds}
          onSaved={handleSaved}
          onCategoriesOutdated={() => void refreshCategories()}
          readUnavailable={Boolean(categoriesRead.error || preferencesRead.error || profileRead.error)}
        />
      )}
    </section>
  )
}
